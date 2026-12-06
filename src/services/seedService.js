import { collection, doc, getDoc, getDocs, setDoc, writeBatch } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../config/firebase.js';
import { dbHelper } from './dbHelper.js';
import { companyService } from './companyService';
import { vendorService } from './vendorService';
import { userService } from './userService';
import { INITIAL_COMPANIES_SEED, INITIAL_FREIGHT_RATES_SEED } from '../data/freightSeedData';
import { RO_MASTER_SEED_DATA } from '../data/roSeedData';
import { PAGES_CONFIG } from '../data/pagesConfig';

const LOCAL_WIPE_KEY = 'mlv_wipe_2026_12_04_v2';
const FIRESTORE_WIPE_DOC = 'clean_wipe_2026_12_04_v2';

const ALL_COLLECTIONS_TO_WIPE = Array.from(new Set([
  'activityLogs',
  'assetPassingRequests',
  'batteries',
  'batteryExpenses',
  'companies',
  'companyAccounts',
  'companyBankAccounts',
  'creditBills',
  'customers',
  'dailyMaintenanceChecks',
  'dailyMaintenanceVouchers',
  'depos',
  'driverExpenses',
  'emis',
  'employees',
  'extraHsdAllotments',
  'freightRates',
  'fuelRequests',
  'garageRepairJobs',
  'imports',
  'ledgers',
  'maintenanceChatMessages',
  'maintenanceLogs',
  'mobilDrums',
  'mobilStockIn',
  'mobilStockOut',
  'monthlyFreightSheets',
  'monthlyReportVerifications',
  'otpCardRecharges',
  'otpFuelCards',
  'otpFuelEntries',
  'paymentsReceived',
  'petrolPumps',
  'plants',
  'pumpFuelDispatches',
  'pumpPriceRevisions',
  'ros',
  'sparePartsSales',
  'subCompanies',
  'tollTransactions',
  'ttDocumentRenewals',
  'ttDocuments',
  'ttFuelBalanceLogs',
  'ttFuelBalances',
  'ttHistory',
  'ttLoadings',
  'tts',
  'ttVaultBinders',
  'ttVaultPapers',
  'tyreExpenses',
  'tyreMasterCatalog',
  'tyres',
  'users',
  'vehicleKhataEdits',
  'vendorDisbursements',
  'vendors',
  'workAllocations',
  ...Object.keys(PAGES_CONFIG).map((pageId) => `page_${pageId.replace(/-/g, '_')}`)
]));

const clearLocalStorageKeys = () => {
  if (typeof localStorage === 'undefined') return;
  try {
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (
        key &&
        (key.startsWith('omlv_db_') ||
          key.startsWith('omlv_menu_pref_') ||
          key === 'omlv_session_user' ||
          key === 'omlv_primary_admin_user' ||
          key === 'omlv_inspecting_vendor' ||
          key === 'omlv_active_page')
      ) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch (err) {
    console.warn('[seedService] Local storage cleanup warning:', err);
  }
  if (typeof sessionStorage !== 'undefined') {
    try {
      sessionStorage.removeItem('omlv_active_page');
    } catch {
      // Ignore storage access restrictions
    }
  }
};

export const seedService = {
  /**
   * One-time global wipe across Firestore and localStorage to deliver a clean empty state
   * with only the bootstrap Super Admin (PUPU) remaining.
   */
  wipeAllWebsiteDataOnce: async () => {
    const alreadyWipedLocal =
      typeof localStorage !== 'undefined' && localStorage.getItem(LOCAL_WIPE_KEY) === 'done';

    if (isFirebaseConfigured && db) {
      try {
        const metaRef = doc(db, 'systemMeta', FIRESTORE_WIPE_DOC);
        const metaSnap = await getDoc(metaRef);

        if (metaSnap.exists()) {
          if (!alreadyWipedLocal) {
            clearLocalStorageKeys();
            await userService.listUsers(true);
            localStorage.setItem(LOCAL_WIPE_KEY, 'done');
            return { wiped: true, localCleanedOnly: true };
          }
          return { wiped: false };
        }

        // First-ever global wipe across all Firestore collections
        for (const colName of ALL_COLLECTIONS_TO_WIPE) {
          const snap = await getDocs(collection(db, colName));
          if (!snap.empty) {
            const docsList = snap.docs;
            for (let i = 0; i < docsList.length; i += 400) {
              const batch = writeBatch(db);
              docsList.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
              await batch.commit();
            }
          }
        }

        clearLocalStorageKeys();
        await setDoc(metaRef, {
          wipedAt: new Date().toISOString(),
          version: LOCAL_WIPE_KEY
        });
        await userService.listUsers(true);
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(LOCAL_WIPE_KEY, 'done');
        }
        return { wiped: true, firestoreCleared: true };
      } catch (err) {
        console.warn('[seedService] Global Firestore wipe fallback to local wipe:', err);
      }
    }

    if (alreadyWipedLocal) {
      return { wiped: false };
    }

    clearLocalStorageKeys();
    await userService.listUsers(true);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LOCAL_WIPE_KEY, 'done');
    }
    return { wiped: true, localCleared: true };
  },
  // Check if initial data is already seeded (runs silently on boot)
  checkIsSeeded: async () => {
    const existingCompanies = await dbHelper.list('companies', {}, 'createdAt', 'desc', { silent: true });
    const existingRates = await dbHelper.list('freightRates', {}, 'createdAt', 'desc', { silent: true });
    return existingCompanies.length > 0 && existingRates.length > 0;
  },

  // Idempotent seed runner
  seedAllInitialData: async () => {
    const silentOpt = { silent: true };
    const summary = {
      companiesCreated: 0,
      subCompaniesCreated: 0,
      plantsCreated: 0,
      ratesCreated: 0,
      skipped: 0
    };

    console.info('[seedService] Starting idempotent database seeding...');

    // 1. Seed Companies & Sub-Companies
    const existingCompanies = await dbHelper.list('companies', {}, 'name', 'asc', silentOpt);
    const existingSubs = await dbHelper.list('subCompanies', {}, 'name', 'asc', silentOpt);

    for (const compData of INITIAL_COMPANIES_SEED) {
      let company = existingCompanies.find(c => c.name.toUpperCase() === compData.name.toUpperCase());

      if (!company) {
        company = await dbHelper.create('companies', {
          name: compData.name,
          code: compData.code,
          description: compData.description,
          isActive: true
        }, `comp_${compData.name.toLowerCase()}`, silentOpt);
        summary.companiesCreated++;
      }

      // Seed Sub-Companies for this company
      for (const subName of compData.subCompanies) {
        const subExists = existingSubs.find(
          s => s.companyId === company.id && s.name.toUpperCase() === subName.toUpperCase()
        );

        if (!subExists) {
          await dbHelper.create('subCompanies', {
            companyId: company.id,
            companyName: company.name,
            name: subName,
            code: `${compData.code}-${subName.slice(0, 3).toUpperCase()}`,
            description: `Sub-company ${subName} under ${compData.name}`,
            isActive: true
          }, `sub_${compData.name.toLowerCase()}_${subName.toLowerCase()}`, silentOpt);
          summary.subCompaniesCreated++;
        } else {
          summary.skipped++;
        }
      }
    }

    // 2. Default Plants (Empty by default for client to enter real terminals)
    // 3. Employees (Empty by default for client to register real drivers and staff)
    // 4. Vehicles / TTs (Empty by default for client to register real fleet)

    // 5. Retail Outlets (Empty by default for client to register real ROs)

    // 6. Seed Freight Rates with stable deterministic doc IDs to guarantee idempotency
    const existingRates = await dbHelper.list('freightRates', {}, 'createdAt', 'desc', silentOpt);
    const existingRateKeys = new Set(
      existingRates.map(r => `${r.companyName}_${r.subCompanyName}_${r.capacityKL}_${r.distanceSlab}_${r.routeFrom}_${r.routeTo}`)
    );

    for (const rateItem of INITIAL_FREIGHT_RATES_SEED) {
      const rateKey = `${rateItem.companyName}_${rateItem.subCompanyName}_${rateItem.capacityKL}_${rateItem.distanceSlab}_${rateItem.routeFrom}_${rateItem.routeTo}`;

      if (!existingRateKeys.has(rateKey)) {
        const fromSlug = (rateItem.routeFrom || '').replace(/[^a-zA-Z0-9]/g, '_').toLowerCase();
        const toSlug = (rateItem.routeTo || '').replace(/[^a-zA-Z0-9]/g, '_').toLowerCase();
        const docId = `fr_${rateItem.companyName.toLowerCase()}_${rateItem.subCompanyName.toLowerCase()}_${rateItem.capacityKL || 'all'}_${rateItem.distanceSlab.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase()}_${fromSlug}_${toSlug}`;
        await dbHelper.create('freightRates', {
          ...rateItem,
          isActive: true
        }, docId, silentOpt);
        existingRateKeys.add(rateKey);
        summary.ratesCreated++;
      } else {
        summary.skipped++;
      }
    }

    // 7. Vendors (Empty by default for client to add real workshops, spares & pumps)
    // 8. Toll Transactions (Empty by default for client to import real FASTag logs)

    // 9. Seed default system users (Super Admin PUPU)
    await userService.listUsers(true);

    // 10. Seed all other system modules from PAGES_CONFIG into Firestore
    summary.systemPagesSeeded = 0;
    const customPages = ['company-master', 'plant-master', 'tt-master', 'employee-master', 'ro-master', 'customer-master', 'vendor-master', 'account-ledger', 'freight-master', 'toll-master', 'tt-loading-report', 'create-user', 'user-screen-access'];

    for (const [pageId, pConfig] of Object.entries(PAGES_CONFIG)) {
      if (customPages.includes(pageId) || !pConfig.data || pConfig.data.length === 0) continue;

      const colName = `page_${pageId.replace(/-/g, '_')}`;
      const existing = await dbHelper.list(colName, {}, 'createdAt', 'desc', silentOpt);
      if (existing.length === 0) {
        for (const item of pConfig.data) {
          const docId = item.id || item.code || item.sl || item.no || undefined;
          await dbHelper.create(colName, {
            ...item,
            isActive: true
          }, docId ? `doc_${String(docId).replace(/[^a-zA-Z0-9]/g, '_').toLowerCase()}` : undefined, silentOpt);
          summary.systemPagesSeeded++;
        }
      }
    }

    console.info('[seedService] Seeding complete:', summary);
    return summary;
  }
};
