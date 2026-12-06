import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  serverTimestamp
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../config/firebase.js';
import { loadingTracker } from './loadingTracker.js';

const ISOLATED_COLLECTIONS = new Set([
  'ttLoadings',
  'dailyMaintenanceVouchers',
  'dailyMaintenanceChecks',
  'driverExpenses',
  'otpFuelEntries',
  'mobilStockIn',
  'mobilStockOut',
  'tyres',
  'batteries',
  'maintenanceLogs',
  'creditBills',
  'paymentsReceived',
  'vendorDisbursements',
  'emis'
]);

const getActiveSessionUser = () => {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem('omlv_session_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const applyUserIsolation = (collectionName, items) => {
  if (!ISOLATED_COLLECTIONS.has(collectionName)) return items;
  const user = getActiveSessionUser();
  if (!user || user.role === 'Super Administrator' || user.isSuperAdmin) {
    return items;
  }
  if (
    user.role === 'Daily Maintenance Admin' &&
    (collectionName === 'dailyMaintenanceVouchers' || collectionName === 'dailyMaintenanceChecks')
  ) {
    return items;
  }
  const uId = String(user.id || user.uid || '').trim();
  const uCode = String(user.userId || '').trim().toLowerCase();
  return items.filter((item) => {
    if (!item.createdById && !item.createdByUserId) return false;
    if (uId && item.createdById === uId) return true;
    if (uCode && String(item.createdByUserId || '').trim().toLowerCase() === uCode) return true;
    if (uId && item.assignedToUserId === uId) return true;
    return false;
  });
};

// Helper to generate a unique random ID
export const generateId = (prefix = 'doc') => {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
};

// In-memory store fallback when localStorage is unavailable (Node.js/testing/SSR)
const memStore = {};

// Local storage fallback adapter for dev/offline mode
const localAdapter = {
  getCollection: (name) => {
    try {
      if (typeof localStorage !== 'undefined') {
        const data = localStorage.getItem(`omlv_db_${name}`);
        return data ? JSON.parse(data) : [];
      }
      return memStore[name] || [];
    } catch (e) {
      console.error('Local adapter read error:', e);
      return memStore[name] || [];
    }
  },
  setCollection: (name, items) => {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(`omlv_db_${name}`, JSON.stringify(items));
      }
      memStore[name] = items;
    } catch (e) {
      console.error('Local adapter write error:', e);
      memStore[name] = items;
    }
  },
  list: async (name, filters = {}) => {
    let items = localAdapter.getCollection(name);
    // Apply filters
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== null && value !== '') {
        items = items.filter(item => item[key] === value);
      }
    }
    return items;
  },
  get: async (name, id) => {
    const items = localAdapter.getCollection(name);
    return items.find(item => item.id === id) || null;
  },
  create: async (name, data, customId = null) => {
    const items = localAdapter.getCollection(name);
    const id = customId || generateId(name.slice(0, 3));
    const now = new Date().toISOString();
    const existingIndex = items.findIndex(item => item.id === id);

    const newDoc = {
      ...(existingIndex !== -1 ? items[existingIndex] : {}),
      ...data,
      id,
      isActive: data.isActive !== undefined ? data.isActive : true,
      createdAt: (existingIndex !== -1 && items[existingIndex].createdAt) ? items[existingIndex].createdAt : now,
      updatedAt: now
    };

    if (existingIndex !== -1) {
      items[existingIndex] = newDoc;
    } else {
      items.unshift(newDoc);
    }

    localAdapter.setCollection(name, items);
    return newDoc;
  },
  update: async (name, id, updates) => {
    const items = localAdapter.getCollection(name);
    const index = items.findIndex(item => item.id === id);
    if (index === -1) throw new Error(`Document ${id} not found in ${name}`);
    const updated = {
      ...items[index],
      ...updates,
      updatedAt: new Date().toISOString()
    };
    items[index] = updated;
    localAdapter.setCollection(name, items);
    return updated;
  },
  delete: async (name, id, soft = true) => {
    const items = localAdapter.getCollection(name);
    if (soft) {
      return localAdapter.update(name, id, { isActive: false });
    }
    const filtered = items.filter(item => item.id !== id);
    localAdapter.setCollection(name, filtered);
    return { success: true };
  }
};

// Generic DB Helper with Firebase or Local fallback
export const dbHelper = {
  list: async (collectionName, filters = {}, sortBy = 'createdAt', sortOrder = 'desc', options = {}) => {
    const run = async () => {
      if (!isFirebaseConfigured || !db) {
        const localRes = await localAdapter.list(collectionName, filters);
        return applyUserIsolation(collectionName, localRes);
      }
      try {
        const colRef = collection(db, collectionName);
        let q = query(colRef);
        // Add filters
        for (const [key, value] of Object.entries(filters)) {
          if (value !== undefined && value !== null && value !== '') {
            q = query(q, where(key, '==', value));
          }
        }
        const snapshot = await getDocs(q);
        const results = [];
        snapshot.forEach(docSnap => {
          results.push({ id: docSnap.id, ...docSnap.data() });
        });
        return applyUserIsolation(collectionName, results);
      } catch (err) {
        console.warn(`[dbHelper] Firestore error on ${collectionName}, falling back to local:`, err);
        const localRes = await localAdapter.list(collectionName, filters);
        return applyUserIsolation(collectionName, localRes);
      }
    };
    if (options?.silent) return run();
    return loadingTracker.trackRead(run);
  },

  get: async (collectionName, id, options = {}) => {
    if (!id) return null;
    const run = async () => {
      if (!isFirebaseConfigured || !db) {
        return localAdapter.get(collectionName, id);
      }
      try {
        const docRef = doc(db, collectionName, id);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          return { id: docSnap.id, ...docSnap.data() };
        }
        return null;
      } catch (err) {
        console.warn(`[dbHelper] Firestore get error on ${collectionName}/${id}:`, err);
        return localAdapter.get(collectionName, id);
      }
    };
    if (options?.silent) return run();
    return loadingTracker.trackRead(run);
  },

  create: async (collectionName, data, customId = null, options = {}) => {
    const run = async () => {
      const id = customId || generateId(collectionName.slice(0, 3));
      const now = new Date().toISOString();
      const activeUser = getActiveSessionUser();
      const payload = {
        ...data,
        id,
        ...(activeUser && !data.createdById
          ? {
              createdById: activeUser.id || activeUser.uid || '',
              createdByUserId: activeUser.userId || '',
              createdByRole: activeUser.role || ''
            }
          : {}),
        isActive: data.isActive !== undefined ? data.isActive : true,
        createdAt: now,
        updatedAt: now
      };

      if (!isFirebaseConfigured || !db) {
        return localAdapter.create(collectionName, payload, id);
      }
      try {
        const docRef = doc(db, collectionName, id);
        await setDoc(docRef, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        return payload;
      } catch (err) {
        console.warn(`[dbHelper] Firestore create error on ${collectionName}:`, err);
        return localAdapter.create(collectionName, payload, id);
      }
    };
    if (options?.silent) return run();
    return loadingTracker.trackAction(options?.loaderLabel || 'Creating / Saving record...', run);
  },

  update: async (collectionName, id, updates, options = {}) => {
    if (!id) throw new Error('Document ID required for update');
    const run = async () => {
      if (!isFirebaseConfigured || !db) {
        return localAdapter.update(collectionName, id, updates);
      }
      try {
        const docRef = doc(db, collectionName, id);
        await updateDoc(docRef, {
          ...updates,
          updatedAt: serverTimestamp()
        });
        return { id, ...updates };
      } catch (err) {
        console.warn(`[dbHelper] Firestore update error on ${collectionName}/${id}:`, err);
        return localAdapter.update(collectionName, id, updates);
      }
    };
    if (options?.silent) return run();
    return loadingTracker.trackAction(options?.loaderLabel || 'Updating record...', run);
  },

  delete: async (collectionName, id, soft = true, options = {}) => {
    if (!id) throw new Error('Document ID required for delete');
    const run = async () => {
      if (soft) {
        return dbHelper.update(collectionName, id, { isActive: false }, { ...options, silent: true });
      }
      if (!isFirebaseConfigured || !db) {
        return localAdapter.delete(collectionName, id, false);
      }
      try {
        const docRef = doc(db, collectionName, id);
        await deleteDoc(docRef);
        return { success: true };
      } catch (err) {
        console.warn(`[dbHelper] Firestore hard delete error:`, err);
        return localAdapter.delete(collectionName, id, false);
      }
    };
    if (options?.silent) return run();
    return loadingTracker.trackAction(options?.loaderLabel || (soft ? 'Deactivating / Deleting record...' : 'Deleting record...'), run);
  }
};
