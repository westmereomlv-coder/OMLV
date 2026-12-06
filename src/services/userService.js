import { dbHelper } from './dbHelper.js';

export const SYSTEM_ROLES = [
  'Super Administrator',
  'Daily Maintenance Admin',
  'Fleet Manager',
  'Data Manager',
  'Accounts Manager',
  'Fleet Supervisor',
  'Vendor Manager',
  'Staff / Operator',
  'Garage',
  'Spare',
  'Petrol Pump'
];

export const SOFTWARE_SCREENS = [
  // 1. Dashboards & Hubs
  { id: 'dashboard', label: 'Dashboard (Super Admin)', category: 'Dashboards' },
  { id: 'staff-dashboard', label: 'Staff Dashboard (Daily)', category: 'Dashboards' },
  { id: 'fleet-supervisor-hub', label: 'Fleet Supervisor Hub (Allocations & Shift)', category: 'Dashboards' },

  // 2. Core Masters
  { id: 'tt-master', label: 'TT Master (Tanker Trucks)', category: 'Masters' },
  { id: 'company-master', label: 'Company Master & Sub-Companies', category: 'Masters' },
  { id: 'plant-master', label: 'Plant Master', category: 'Masters' },
  { id: 'depo-master', label: 'Depo Master (Reliance)', category: 'Masters' },
  { id: 'ro-master', label: 'RO Master (Retail Outlets)', category: 'Masters' },
  { id: 'reliance-ro-master', label: 'RO Master (Reliance)', category: 'Masters' },
  { id: 'customer-master', label: 'Customer Master', category: 'Masters' },
  { id: 'employee-master', label: 'Employee Master (Drivers & Staff)', category: 'Masters' },
  { id: 'vendor-master', label: 'Vendor Master', category: 'Masters' },
  { id: 'account-ledger', label: 'Ledger Master (8.1 & 8.2)', category: 'Masters' },
  { id: 'toll-master', label: 'Toll Master & Reports', category: 'Toll & FASTag' },
  { id: 'client-monthly-freight', label: 'Client Monthly Freight & P&L', category: 'Toll & FASTag' },
  { id: 'freight-master', label: 'Freight Master', category: 'Masters' },
  { id: 'reliance-freight-master', label: 'Reliance Freight Master', category: 'Masters' },
  { id: 'fuel-master', label: 'Fuel Master & Rates', category: 'Masters' },
  { id: 'maintenance-category-master', label: 'Maintenance Category Master', category: 'Masters' },
  { id: 'expense-category-master', label: 'Expense Category Master (11 Heads)', category: 'Masters' },
  { id: 'bank-master', label: 'Bank Master (Company Accounts)', category: 'Masters' },
  { id: 'salary-master', label: 'Salary Master', category: 'Masters' }, ,

  // 3. TT Loading & Operations
  { id: 'tt-loading-suite', label: 'TT Loading Suite (Standard)', category: 'TT Loading' },
  { id: 'reliance-tt-loading', label: 'Reliance TT Loading & Supply', category: 'TT Loading' },
  { id: 'hsd-balance-master', label: 'Balance Master (Fuel L)', category: 'TT Loading' },
  { id: 'allot-hsd', label: 'Allot Extra HSD', category: 'TT Loading' },
  { id: 'otp-card-master', label: 'OTP Card Master', category: 'OTP' },
  { id: 'otp-fuel', label: 'OTP Fuel', category: 'OTP' },
  { id: 'tt-loading-report', label: 'TT Loading & Shortage Reports', category: 'TT Loading' },
  { id: 'toll-check', label: 'Monthly Toll Check', category: 'TT Loading' },
  { id: 'freight-check', label: 'Freight Check & Audit', category: 'TT Loading' },

  // 4. Driver Expense & Passing
  { id: 'driver-expense-suite', label: 'Driver Expense Ledger', category: 'Driver & Passing' },
  { id: 'driver-expense-index', label: 'Driver Transaction Master', category: 'Driver & Passing' },
  { id: 'central-passing', label: 'Central Passing Hub', category: 'Passing & Approvals' },

  // 5. Maintenance & Daily Repairs
  { id: 'daily-maintenance-dashboard', label: 'Daily Maintenance Admin Dashboard', category: 'Maintenance' },
  { id: 'daily-maintenance-chat', label: 'Daily Maintenance Team Chat', category: 'Maintenance' },
  { id: 'maintenance-suite', label: 'Maintenance & Garage Dispatch Hub', category: 'Maintenance' },
  { id: 'reported-problem-index', label: 'Reported Problem', category: 'Maintenance' },
  { id: 'job-card-index', label: 'Job Card', category: 'Maintenance' },
  { id: 'spare-parts-bill-index', label: 'Spare Parts Bill', category: 'Maintenance' },
  { id: 'labour-bill-index', label: 'Labour Bill', category: 'Maintenance' },

  // 6. Tyres, Battery & Mobil Oil
  { id: 'mobil-oil-hub', label: '1. Mobil / Engine Oil Hub', category: 'Tyres, Battery & Oil' },
  { id: 'tyre-master', label: '2. Tyre Master (Stock)', category: 'Tyres, Battery & Oil' },
  { id: 'tyre-management', label: '3. Tyre & Retread Hub', category: 'Tyres, Battery & Oil' },
  { id: 'battery-management', label: '4. Battery Management', category: 'Tyres, Battery & Oil' },

  // 7. TT Documents (Compliance & Expiries)
  { id: 'tt-document-index', label: 'TT Document List (8 Expiries)', category: 'TT Documents' },
  { id: 'tt-document-create', label: 'Create / Renew Document', category: 'TT Documents' },
  { id: 'tt-vault', label: 'TT Vault (Haddi Files)', category: 'TT Documents' },
  { id: 'tt-document-warnings', label: 'Warning Reports (1mo/5d)', category: 'TT Documents' },

  // 8. Accounts & EMI
  { id: 'account-admin-suite', label: 'Accounts Hub', category: 'Accounts' },
  { id: 'payment-received', label: 'Payment Received', category: 'Accounts' },
  { id: 'vendor-payments', label: 'Vendor Payments', category: 'Accounts' },
  { id: 'vehicle-khata', label: 'Vehicle Ledger', category: 'Accounts' },
  { id: 'emi-payment-index', label: 'EMI Payment', category: 'Accounts' },
  { id: 'monthly-report', label: 'Monthly Report', category: 'Accounts' },

  // 9. Vendor & Branch Portals
  { id: 'vendor-management', label: 'Vendor Command Center', category: 'Vendors & Portals' },
  { id: 'garage-users', label: '1. Garage Workshops (Users)', category: 'Vendors & Portals' },
  { id: 'spare-users', label: '2. Spare Parts Stores (Users)', category: 'Vendors & Portals' },
  { id: 'pump-users', label: '3. Petrol Pump Outlets (Users)', category: 'Vendors & Portals' },
  { id: 'garage-dashboard', label: 'Garage Dashboard Portal', category: 'Vendors & Portals' },
  { id: 'garage-profile', label: 'Workshop Profile & KYC', category: 'Vendors & Portals' },
  { id: 'spare-dashboard', label: 'Spare Parts Dashboard Portal', category: 'Vendors & Portals' },
  { id: 'spare-profile', label: 'Store Profile & KYC', category: 'Vendors & Portals' },
  { id: 'pump-dashboard', label: 'Petrol Pump Dashboard Portal', category: 'Vendors & Portals' },

  // 10. Administration & Settings
  { id: 'create-user', label: 'User Setting (Create & Edit Users)', category: 'User Setting' },
  { id: 'user-screen-access', label: 'Manage Software (Screen Access)', category: 'User Setting' }
];

// Backward-compatible alias for all components referencing MASTER_SCREENS
export const MASTER_SCREENS = SOFTWARE_SCREENS;

export const SCREEN_CATEGORIES = [
  'All',
  'Dashboards',
  'Masters',
  'TT Loading',
  'Driver & Passing',
  'Maintenance',
  'Tyres, Battery & Oil',
  'TT Documents',
  'Accounts & EMI',
  'Vendors & Portals',
  'User Settings'
];

export const CRUD_ACTIONS = [
  { key: 'read', label: 'View / Read' },
  { key: 'create', label: 'Add / Create' },
  { key: 'update', label: 'Edit / Update' },
  { key: 'delete', label: 'Delete / Deactivate' }
];

export const createFullCrudMap = () => ({
  read: true,
  create: true,
  update: true,
  delete: true
});

export const createReadOnlyMap = () => ({
  read: true,
  create: false,
  update: false,
  delete: false
});

export const createNoAccessMap = () => ({
  read: false,
  create: false,
  update: false,
  delete: false
});

const grantList = (perms, ids, factory = createFullCrudMap) => {
  ids.forEach(id => {
    perms[id] = factory();
  });
};

// Helper to build a complete screen CRUD permission dictionary for a role across ALL software modules
export const buildRoleCrudPermissions = (role) => {
  const perms = {};
  SOFTWARE_SCREENS.forEach(screen => {
    perms[screen.id] = createNoAccessMap();
  });

  if (role === 'Super Administrator') {
    SOFTWARE_SCREENS.forEach(screen => {
      if (screen.id === 'daily-maintenance-dashboard' || screen.id === 'daily-maintenance-index') {
        perms[screen.id] = createNoAccessMap();
      } else {
        perms[screen.id] = createFullCrudMap();
      }
    });
    return perms;
  }

  if (role === 'Daily Maintenance Admin') {
    grantList(perms, ['daily-maintenance-dashboard', 'daily-maintenance-index', 'daily-maintenance-chat'], createFullCrudMap);
    grantList(perms, [
      'tt-master', 'company-master', 'employee-master', 'vendor-master', 'bank-master',
      'garage-dashboard', 'spare-dashboard', 'mobil-oil-hub', 'tyre-master', 'tyre-management', 'battery-management'
    ], createReadOnlyMap);
    return perms;
  }

  if (role === 'Garage') {
    grantList(perms, ['garage-dashboard', 'garage-profile'], createFullCrudMap);
    grantList(perms, ['tt-master'], createReadOnlyMap);
    return perms;
  }

  if (role === 'Spare') {
    grantList(perms, ['spare-dashboard', 'spare-profile'], createFullCrudMap);
    grantList(perms, ['tt-master'], createReadOnlyMap);
    return perms;
  }

  if (role === 'Petrol Pump') {
    grantList(perms, ['pump-dashboard'], createFullCrudMap);
    grantList(perms, ['tt-master'], createReadOnlyMap);
    return perms;
  }

  if (role === 'Vendor Manager') {
    grantList(perms, [
      'vendor-management', 'fleet-supervisor-hub', 'daily-maintenance-chat',
      'garage-users', 'spare-users', 'pump-users',
      'garage-dashboard', 'spare-dashboard', 'pump-dashboard',
      'garage-profile', 'spare-profile', 'vendor-master'
    ], createFullCrudMap);
    grantList(perms, ['dashboard', 'tt-master'], createReadOnlyMap);
    return perms;
  }

  if (role === 'Fleet Supervisor') {
    grantList(perms, [
      'fleet-supervisor-hub', 'tt-master', 'daily-maintenance-chat',
      'garage-users', 'spare-users', 'garage-dashboard', 'spare-dashboard',
      'maintenance-suite', 'reported-problem-index', 'job-card-index'
    ], createFullCrudMap);
    grantList(perms, [
      'dashboard', 'company-master', 'plant-master',
      'mobil-oil-hub', 'tyre-master', 'tyre-management', 'battery-management'
    ], createReadOnlyMap);
    return perms;
  }

  if (role === 'Fleet Manager') {
    grantList(perms, [
      'dashboard', 'staff-dashboard', 'fleet-supervisor-hub', 'daily-maintenance-chat',
      'tt-master', 'toll-master', 'employee-master',
      'tt-loading-suite', 'reliance-tt-loading', 'hsd-balance-master', 'allot-hsd', 'otp-card-master', 'otp-fuel', 'tt-loading-report', 'toll-check', 'freight-check',
      'driver-expense-suite', 'driver-expense-index',
      'maintenance-suite', 'reported-problem-index',
      'job-card-index', 'spare-parts-bill-index', 'labour-bill-index',
      'mobil-oil-hub', 'tyre-master', 'tyre-management', 'battery-management',
      'tt-document-index', 'tt-document-create', 'tt-vault', 'tt-document-warnings'
    ], createFullCrudMap);
    grantList(perms, ['company-master', 'plant-master'], () => ({ read: true, create: true, update: true, delete: false }));
    grantList(perms, ['ro-master', 'reliance-ro-master', 'vendor-master', 'garage-users', 'spare-users', 'pump-users', 'garage-dashboard', 'spare-dashboard', 'pump-dashboard'], createReadOnlyMap);
    return perms;
  }

  if (role === 'Data Manager') {
    grantList(perms, [
      'dashboard', 'staff-dashboard', 'daily-maintenance-chat',
      'company-master', 'plant-master', 'depo-master', 'ro-master', 'reliance-ro-master', 'customer-master',
      'vendor-master', 'account-ledger', 'freight-master', 'reliance-freight-master', 'salary-master',
      'account-admin-suite', 'payment-received', 'vendor-payments',
      'vehicle-khata', 'emi-payment-index', 'account-group', 'account-sub-ledger',
      'tt-loading-suite', 'reliance-tt-loading', 'hsd-balance-master', 'allot-hsd', 'otp-card-master', 'otp-fuel', 'tt-loading-report', 'freight-check'
    ], createFullCrudMap);
    grantList(perms, ['tt-master', 'employee-master'], createReadOnlyMap);
    return perms;
  }

  if (role === 'Accounts Manager') {
    grantList(perms, [
      'dashboard', 'staff-dashboard', 'daily-maintenance-chat',
      'vendor-master', 'customer-master', 'account-ledger', 'freight-master', 'salary-master',
      'account-admin-suite', 'payment-received', 'vendor-payments',
      'vehicle-khata', 'emi-payment-index', 'account-group', 'account-sub-ledger',
      'central-passing', 'passing-spare-parts', 'passing-labour-bill', 'passing-trip-expense',
      'driver-expense-suite', 'driver-expense-index'
    ], createFullCrudMap);
    grantList(perms, ['tt-master', 'tt-loading-suite', 'reliance-tt-loading', 'hsd-balance-master', 'allot-hsd', 'otp-card-master', 'otp-fuel', 'tt-loading-report', 'freight-check'], createReadOnlyMap);
    return perms;
  }

  if (role === 'Staff / Operator') {
    grantList(perms, ['staff-dashboard', 'daily-maintenance-chat', 'tt-loading-suite', 'reliance-tt-loading', 'hsd-balance-master', 'allot-hsd', 'otp-card-master', 'otp-fuel', 'driver-expense-suite'], createFullCrudMap);
    grantList(perms, ['tt-master', 'plant-master', 'ro-master', 'reliance-ro-master'], createReadOnlyMap);
    return perms;
  }

  // Fallback generic defaults
  perms['staff-dashboard'] = createFullCrudMap();
  return perms;
};

// Normalize any permission structure (object map, string array, legacy) into uniform CRUD object
export const normalizeUserPermissions = (perms, role = 'Fleet Manager') => {
  if (!perms) {
    return buildRoleCrudPermissions(role);
  }

  // If already an object map
  if (typeof perms === 'object' && !Array.isArray(perms)) {
    const defaultTemplate = buildRoleCrudPermissions(role);
    const result = { ...defaultTemplate };
    Object.keys(perms).forEach(screenId => {
      const val = perms[screenId];
      if (typeof val === 'boolean') {
        result[screenId] = val ? createFullCrudMap() : createNoAccessMap();
      } else if (val && typeof val === 'object') {
        result[screenId] = {
          read: Boolean(val.read || val.create || val.update || val.delete),
          create: Boolean(val.create),
          update: Boolean(val.update || val.edit),
          delete: Boolean(val.delete)
        };
      }
    });
    return result;
  }

  // If array of screen IDs or screen:action strings (legacy or compact format)
  if (Array.isArray(perms)) {
    const result = {};
    SOFTWARE_SCREENS.forEach(screen => {
      result[screen.id] = createNoAccessMap();
    });

    perms.forEach(item => {
      if (typeof item === 'string') {
        if (item.includes(':')) {
          const [screenId, act] = item.split(':');
          const normalizedAct = act === 'edit' ? 'update' : act;
          if (!result[screenId]) result[screenId] = createNoAccessMap();
          result[screenId][normalizedAct] = true;
          if (['create', 'update', 'delete'].includes(normalizedAct)) {
            result[screenId].read = true;
          }
        } else {
          result[item] = createFullCrudMap();
        }
      }
    });

    return result;
  }

  return buildRoleCrudPermissions(role);
};

export const ROLE_DEFAULT_PERMISSIONS = SYSTEM_ROLES.reduce((acc, r) => {
  acc[r] = buildRoleCrudPermissions(r);
  return acc;
}, {});

const DEFAULT_USERS_SEED = [
  {
    id: 'usr_pupu',
    userId: 'PUPU',
    name: 'PUPU (Admin Master)',
    role: 'Super Administrator',
    password: 'PUPU@7777',
    permissions: buildRoleCrudPermissions('Super Administrator'),
    lastLogin: 'Never',
    status: 'Active',
    isActive: true,
    createdAt: new Date().toISOString()
  },
  {
    id: 'usr_daily_maint',
    userId: 'daily_maint',
    name: 'Daily Maintenance Admin',
    role: 'Daily Maintenance Admin',
    password: 'maint123',
    permissions: buildRoleCrudPermissions('Daily Maintenance Admin'),
    lastLogin: 'Never',
    status: 'Active',
    isActive: true,
    createdAt: new Date().toISOString()
  }
];

export const userService = {
  getDefaultPermissionsForRole: (role) => {
    return buildRoleCrudPermissions(role || 'Fleet Supervisor');
  },

  normalizeUserPermissions: (perms, role) => {
    return normalizeUserPermissions(perms, role);
  },

  hasPermission: (user, screenId, action = 'read') => {
    if (!user) return false;
    if (screenId === 'daily-maintenance-dashboard' || screenId === 'daily-maintenance-index') {
      return user.role === 'Daily Maintenance Admin';
    }
    if (screenId === 'daily-maintenance-chat' && ['Garage', 'Spare', 'Petrol Pump'].includes(user.role)) {
      return false;
    }
    if (user.role === 'Super Administrator' || user.isSuperAdmin) return true;

    const normalizedAction = action === 'edit' ? 'update' : action;
    const perms = normalizeUserPermissions(user.permissions, user.role);

    let effectiveId = screenId;
    if (!perms[effectiveId]) {
      if (['tt-loading-bpcl', 'tt-loading-kccl', 'tt-loading-reliance', 'tt-loading-index'].includes(screenId)) {
        effectiveId = 'tt-loading-suite';
      } else if (screenId === 'driver-ledger') {
        effectiveId = 'driver-expense-suite';
      }
    }

    const screenPerm = perms[effectiveId];
    if (!screenPerm) return false;
    if (normalizedAction === 'read') {
      return Boolean(screenPerm.read || screenPerm.create || screenPerm.update || screenPerm.delete);
    }
    return Boolean(screenPerm[normalizedAction]);
  },

  getLandingPage: (user) => {
    if (!user) return 'dashboard';
    if (user.role === 'Super Administrator' || user.isSuperAdmin) return 'dashboard';
    if (user.role === 'Garage' && userService.hasPermission(user, 'garage-dashboard', 'read')) return 'garage-dashboard';
    if (user.role === 'Spare' && userService.hasPermission(user, 'spare-dashboard', 'read')) return 'spare-dashboard';
    if (user.role === 'Petrol Pump' && userService.hasPermission(user, 'pump-dashboard', 'read')) return 'pump-dashboard';
    if (user.role === 'Daily Maintenance Admin') return 'daily-maintenance-dashboard';
    if (userService.hasPermission(user, 'daily-maintenance-chat', 'read')) return 'daily-maintenance-chat';
    if (user.role === 'Fleet Supervisor' && userService.hasPermission(user, 'fleet-supervisor-hub', 'read')) return 'fleet-supervisor-hub';
    if (user.role === 'Vendor Manager' && userService.hasPermission(user, 'vendor-management', 'read')) return 'vendor-management';
    if (userService.hasPermission(user, 'dashboard', 'read')) return 'dashboard';
    if (userService.hasPermission(user, 'staff-dashboard', 'read')) return 'staff-dashboard';
    const firstAllowed = SOFTWARE_SCREENS.find(s => userService.hasPermission(user, s.id, 'read'));
    return firstAllowed ? firstAllowed.id : 'dashboard';
  },

  listUsers: async (includeInactive = false) => {
    let list = await dbHelper.list('users');
    if (!list || list.length === 0) {
      // Seed default users idempotently (silently in background)
      for (const u of DEFAULT_USERS_SEED) {
        await dbHelper.create('users', u, u.id, { silent: true });
      }
      list = await dbHelper.list('users', {}, 'createdAt', 'desc', { silent: true });
    } else {
      // Ensure newly added default seed users exist
      for (const def of DEFAULT_USERS_SEED) {
        const found = list.find(u => u.id === def.id || (u.userId && u.userId.toLowerCase() === def.userId.toLowerCase()));
        if (!found) {
          await dbHelper.create('users', def, def.id, { silent: true });
          list.push(def);
        }
      }
    }
    if (includeInactive) return list;
    return list.filter(u => u.isActive !== false);
  },

  getUser: async (id, options = {}) => {
    return dbHelper.get('users', id, options);
  },

  createUser: async ({ name, userId, password, role, permissions, status = 'Active' }) => {
    if (!name || !name.trim()) throw new Error('Staff Name is required');
    if (!userId || !userId.trim()) throw new Error('Login User ID is required');
    if (!password || !password.trim()) throw new Error('Password is required');
    if (!role) throw new Error('System Role selection is required');

    const cleanUserId = userId.trim();
    const cleanName = name.trim();

    // Check duplicate userId
    const existing = await userService.listUsers(true);
    const duplicate = existing.find(u =>
      (u.userId && u.userId.toLowerCase() === cleanUserId.toLowerCase()) ||
      (u.id && u.id.toLowerCase() === `usr_${cleanUserId.toLowerCase()}`)
    );
    if (duplicate) {
      throw new Error(`User with Login ID "${cleanUserId}" already exists.`);
    }

    const assignedPermissions = normalizeUserPermissions(
      permissions && Object.keys(permissions).length > 0 ? permissions : null,
      role
    );

    const docId = `usr_${cleanUserId.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;

    return dbHelper.create('users', {
      name: cleanName,
      userId: cleanUserId,
      password: password.trim(),
      role,
      permissions: assignedPermissions,
      lastLogin: 'Never',
      status: status || 'Active',
      isActive: status !== 'Inactive',
      createdAt: new Date().toISOString()
    }, docId);
  },

  updateUser: async (id, updates) => {
    if (!id) throw new Error('User ID required for update');
    const existing = await dbHelper.get('users', id);
    const cleanUpdates = { ...updates };

    if (cleanUpdates.name) cleanUpdates.name = cleanUpdates.name.trim();
    if (cleanUpdates.userId) cleanUpdates.userId = cleanUpdates.userId.trim();
    if (cleanUpdates.status) cleanUpdates.isActive = cleanUpdates.status !== 'Inactive';

    const targetRole = cleanUpdates.role || existing?.role || 'Fleet Manager';
    if (cleanUpdates.permissions) {
      cleanUpdates.permissions = normalizeUserPermissions(cleanUpdates.permissions, targetRole);
    } else if (cleanUpdates.role && cleanUpdates.role !== existing?.role) {
      cleanUpdates.permissions = buildRoleCrudPermissions(cleanUpdates.role);
    }

    cleanUpdates.updatedAt = new Date().toISOString();
    return dbHelper.update('users', id, cleanUpdates);
  },

  deleteUser: async (id, soft = false) => {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(`omlv_menu_pref_${id}`);
      }
    } catch {
      // ignore storage access errors
    }
    return dbHelper.delete('users', id, soft);
  },

  recordLogin: async (userIdOrDocId) => {
    const all = await userService.listUsers(true);
    const user = all.find(u =>
      u.id === userIdOrDocId ||
      (u.userId && u.userId.toLowerCase() === String(userIdOrDocId).toLowerCase())
    );
    if (!user) return null;

    const formattedTime = new Date().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });

    const updates = {
      lastLogin: formattedTime,
      lastLoginAt: new Date().toISOString()
    };

    await dbHelper.update('users', user.id, updates, { silent: true });
    return { ...user, ...updates };
  },

  ensureDefaultAdmin: async () => {
    const pupu = await dbHelper.get('users', 'usr_pupu', { silent: true });
    if (!pupu) {
      return dbHelper.create('users', DEFAULT_USERS_SEED[0], 'usr_pupu', { silent: true });
    }
    return pupu;
  }
};
