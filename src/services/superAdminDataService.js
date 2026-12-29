import { collection, doc, getDocs, setDoc, writeBatch } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../config/firebase';
import { PAGES_CONFIG } from '../data/pagesConfig';

/**
 * Every operational/master/chat/log collection in Firestore.
 * Intentionally preserves:
 *  - `users` (so Super Admin login PUPU is never locked out)
 *  - `whatsappApiMaster` (so Meta API credentials & templates are never lost)
 */
const BASE_CLEAR_COLLECTIONS = [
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
  'khataTransactions',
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
  'page_commercial_taxes',
  'page_managing_director_drawings',
  'page_office_expenses',
  'page_rto_fines',
  'page_statutory_paperwork',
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
  'vehicleKhataEdits',
  'vendorDisbursements',
  'vendors',
  'whatsappPaymentMessages',
  'whatsappSoftwareLogs',
  'workAllocations'
];

export const ALL_CLEAR_COLLECTIONS = Array.from(
  new Set([
    ...BASE_CLEAR_COLLECTIONS,
    ...Object.keys(PAGES_CONFIG).map((pageId) => `page_${pageId.replace(/-/g, '_')}`)
  ])
).filter((c) => c !== 'users' && c !== 'whatsappApiMaster');

const clearLocalCaches = () => {
  if (typeof localStorage === 'undefined') return;
  const toRemove = [];
  for (let i = 0; i < localStorage.length; i += 1) {
    const k = localStorage.key(i);
    if (
      k &&
      (k.startsWith('omlv_db_') ||
        k.startsWith('omlv_cache_') ||
        k === 'omlv_inspecting_vendor')
    ) {
      toRemove.push(k);
    }
  }
  toRemove.forEach((k) => localStorage.removeItem(k));
};

const writeRecords = async (colName, items) => {
  if (!isFirebaseConfigured || !db || !items.length) {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(`omlv_db_${colName}`, JSON.stringify(items));
    }
    return;
  }
  for (let i = 0; i < items.length; i += 400) {
    const batch = writeBatch(db);
    items.slice(i, i + 400).forEach((item) => {
      const ref = doc(db, colName, item.id);
      batch.set(ref, item);
    });
    await batch.commit();
  }
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(`omlv_db_${colName}`, JSON.stringify(items));
  }
};

const isoDaysAgo = (days) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().split('T')[0];
};

export const CLEARABLE_PAGE_GROUPS = [
  { id: 'company-master', label: 'Company Master (Companies & Sub-Companies)', collections: ['companies', 'subCompanies'] },
  { id: 'employee-master', label: 'Employee Master (Drivers / Helpers / Staff)', collections: ['employees'] },
  { id: 'tt-master', label: 'TT Master (Vehicles & Transfer History)', collections: ['tts', 'ttHistory'] },
  { id: 'plant-master', label: 'Plant Master', collections: ['plants'] },
  { id: 'depo-master', label: 'Depo Master (Reliance)', collections: ['depos'] },
  { id: 'ro-master', label: 'RO Master & Reliance RO Master', collections: ['ros'] },
  { id: 'customer-master', label: 'Customer Master', collections: ['customers'] },
  { id: 'vendor-master', label: 'Vendor Master', collections: ['vendors'] },
  { id: 'account-ledger', label: 'Ledger Master & Khata Transactions', collections: ['ledgers', 'khataTransactions', 'vehicleKhataEdits'] },
  { id: 'freight-master', label: 'Freight Master & Reliance Freight', collections: ['freightRates', 'monthlyFreightSheets'] },
  { id: 'bank-master', label: 'Bank Master (Company Accounts)', collections: ['companyBankAccounts', 'companyAccounts'] },
  { id: 'toll-master', label: 'Toll Master & FASTag Transactions', collections: ['tollTransactions'] },
  { id: 'tt-loading', label: 'TT Loading Dispatches', collections: ['ttLoadings'] },
  { id: 'fuel-requests', label: 'Fuel Requests & Pump Dispatches', collections: ['fuelRequests', 'pumpFuelDispatches', 'pumpPriceRevisions', 'petrolPumps'] },
  { id: 'hsd-balance', label: 'HSD Balance & Extra Allotments', collections: ['ttFuelBalances', 'ttFuelBalanceLogs', 'extraHsdAllotments'] },
  { id: 'otp-fuel', label: 'OTP Fuel Cards, Recharges & Entries', collections: ['otpFuelCards', 'otpCardRecharges', 'otpFuelEntries'] },
  { id: 'payments-received', label: 'Payments Received', collections: ['paymentsReceived'] },
  { id: 'vendor-payments', label: 'Vendor Disbursements / Payments', collections: ['vendorDisbursements'] },
  { id: 'emi-management', label: 'EMI / Vehicle Loans', collections: ['emis'] },
  { id: 'driver-expenses', label: 'Driver Expenses', collections: ['driverExpenses'] },
  { id: 'maintenance', label: 'Garage Jobs, Spares & Work Allocations', collections: ['garageRepairJobs', 'sparePartsSales', 'workAllocations', 'maintenanceLogs'] },
  { id: 'tyres', label: 'Tyre Master, Tyres & Expenses', collections: ['tyreMasterCatalog', 'tyres', 'tyreExpenses'] },
  { id: 'batteries', label: 'Batteries & Battery Expenses', collections: ['batteries', 'batteryExpenses'] },
  { id: 'mobil-oil', label: 'Mobil Oil Drums & Stock Logs', collections: ['mobilDrums', 'mobilStockIn', 'mobilStockOut'] },
  { id: 'tt-documents', label: 'TT Documents & Vault (Haddi Files)', collections: ['ttDocuments', 'ttDocumentRenewals', 'ttVaultBinders', 'ttVaultPapers'] },
  { id: 'passing', label: 'Passing Hub Requests', collections: ['assetPassingRequests'] },
  { id: 'daily-maint-chat', label: 'Daily Maintenance Chat & Vouchers', collections: ['maintenanceChatMessages', 'dailyMaintenanceChecks', 'dailyMaintenanceVouchers'] },
  { id: 'whatsapp-logs', label: 'Software WhatsApp Message Logs', collections: ['whatsappSoftwareLogs', 'whatsappPaymentMessages'] },
  { id: 'activity-logs', label: 'Activity Logs & Imports', collections: ['activityLogs', 'imports'] }
];

export const superAdminDataService = {
  /**
   * Clears only the selected Firestore collections (for single-page/module resets).
   */
  clearSelectedCollections: async (collectionNames = [], onProgress) => {
    let totalDocsDeleted = 0;
    const safeCols = collectionNames.filter((c) => c !== 'users' && c !== 'whatsappApiMaster');
    for (let idx = 0; idx < safeCols.length; idx += 1) {
      const colName = safeCols[idx];
      onProgress?.(`Clearing ${colName} (${idx + 1}/${safeCols.length})...`);
      if (isFirebaseConfigured && db) {
        try {
          const snap = await getDocs(collection(db, colName));
          if (!snap.empty) {
            const docsList = snap.docs;
            for (let i = 0; i < docsList.length; i += 400) {
              const batch = writeBatch(db);
              docsList.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
              await batch.commit();
            }
            totalDocsDeleted += docsList.length;
          }
        } catch (err) {
          console.warn(`[superAdminDataService] Failed clearing ${colName}:`, err);
        }
      }
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(`omlv_db_${colName}`);
      }
    }
    onProgress?.('Selected page data cleared!');
    return { collectionsCleared: safeCols.length, documentsDeleted: totalDocsDeleted };
  },

  /**
   * Completely wipes ALL Firestore data collections (including WhatsApp chats
   * and Daily Maintenance chats) and local caches back to a clean 0 state.
   * Keeps Super Admin login (`users`) and Meta API config (`whatsappApiMaster`).
   */
  clearAllWebsiteData: async (onProgress) => {
    let totalDocsDeleted = 0;
    let collectionsProcessed = 0;

    for (const colName of ALL_CLEAR_COLLECTIONS) {
      collectionsProcessed += 1;
      onProgress?.(`Clearing ${colName} (${collectionsProcessed}/${ALL_CLEAR_COLLECTIONS.length})...`);

      if (isFirebaseConfigured && db) {
        try {
          const snap = await getDocs(collection(db, colName));
          if (!snap.empty) {
            const docsList = snap.docs;
            for (let i = 0; i < docsList.length; i += 400) {
              const batch = writeBatch(db);
              docsList.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
              await batch.commit();
            }
            totalDocsDeleted += docsList.length;
          }
        } catch (err) {
          console.warn(`[superAdminDataService] Failed clearing ${colName}:`, err);
        }
      }
    }

    clearLocalCaches();
    onProgress?.('All data cleared cleanly!');
    return {
      collectionsCleared: ALL_CLEAR_COLLECTIONS.length,
      documentsDeleted: totalDocsDeleted
    };
  },

  /**
   * Seeds 3-4 realistic, cross-linked sample records across every core module.
   * Does NOT load anything into WhatsApp Chat or Daily Maintenance Chat.
   */
  loadComprehensiveDummyData: async (onProgress) => {
    const nowIso = new Date().toISOString();
    const today = isoDaysAgo(0);
    const yesterday = isoDaysAgo(1);
    const twoDaysAgo = isoDaysAgo(2);
    const threeDaysAgo = isoDaysAgo(3);
    const monthStr = today.slice(0, 7);

    const step = (msg) => onProgress?.(msg);

    // 1. Companies (3) & Sub-Companies (4)
    step('Seeding Companies & Sub-Companies...');
    const companies = [
      { id: 'com_demo_omlv', name: 'OMM MAA LOGIVENTURE PVT LTD', code: 'OMLV', companyType: 'Private Limited', subCompanies: 'BPCL PARADEEP, HPCL KCCL', isActive: true, createdAt: nowIso },
      { id: 'com_demo_omt', name: 'OMM MAA TRANSPORT', code: 'OMT', companyType: 'Partnership', subCompanies: 'RELIANCE', isActive: true, createdAt: nowIso },
      { id: 'com_demo_bgr', name: 'BAL GOPAL ROADWAYS', code: 'BGR', companyType: 'Proprietorship', subCompanies: 'BPCL PARADEEP', isActive: true, createdAt: nowIso }
    ];
    const subCompanies = [
      { id: 'sub_demo_bpcl_p', companyId: 'com_demo_omlv', companyName: 'OMM MAA LOGIVENTURE PVT LTD', name: 'BPCL PARADEEP', code: 'OMLV-BPC', isActive: true, createdAt: nowIso },
      { id: 'sub_demo_hpcl_k', companyId: 'com_demo_omlv', companyName: 'OMM MAA LOGIVENTURE PVT LTD', name: 'HPCL KCCL', code: 'OMLV-HPC', isActive: true, createdAt: nowIso },
      { id: 'sub_demo_rel', companyId: 'com_demo_omt', companyName: 'OMM MAA TRANSPORT', name: 'RELIANCE', code: 'OMT-REL', isActive: true, createdAt: nowIso },
      { id: 'sub_demo_bgr_b', companyId: 'com_demo_bgr', companyName: 'BAL GOPAL ROADWAYS', name: 'BPCL PARADEEP', code: 'BGR-BPC', isActive: true, createdAt: nowIso }
    ];
    await writeRecords('companies', companies);
    await writeRecords('subCompanies', subCompanies);

    // 2. Bank Accounts (3)
    step('Seeding Bank Accounts...');
    const banks = [
      { id: 'bnk_demo_sbi', bankName: 'STATE BANK OF INDIA', accountNumber: '30291823901', ifscCode: 'SBIN0001234', branch: 'Paradeep Main', accountType: 'Current', openingBalance: 1250000, balance: 1250000, openingBalanceDate: '2026-04-01', companyName: 'OMM MAA LOGIVENTURE PVT LTD', isActive: true, createdAt: nowIso },
      { id: 'bnk_demo_hdfc', bankName: 'HDFC BANK', accountNumber: '502000881921', ifscCode: 'HDFC0004321', branch: 'Bhubaneswar', accountType: 'Current', openingBalance: 840000, balance: 840000, openingBalanceDate: '2026-04-01', companyName: 'OMM MAA TRANSPORT', isActive: true, createdAt: nowIso },
      { id: 'bnk_demo_axis', bankName: 'AXIS BANK', accountNumber: '91402001182', ifscCode: 'UTIB0000987', branch: 'Cuttack', accountType: 'Loan / CC', openingBalance: 450000, balance: 450000, openingBalanceDate: '2026-04-01', companyName: 'BAL GOPAL ROADWAYS', isActive: true, createdAt: nowIso }
    ];
    await writeRecords('companyBankAccounts', banks);
    await writeRecords('companyAccounts', banks);

    // 3. Employees (6: 3 Drivers, 1 Helper, 2 Managers)
    step('Seeding Employees (Drivers, Helper & Managers)...');
    const employees = [
      { id: 'emp_demo_drv1', name: 'Ramesh Behera', role: 'Driver', designation: 'Driver', mobile: '+919800000101', dlNo: 'OD05202000111', salary: 18000, status: 'Active', companyName: 'OMM MAA LOGIVENTURE PVT LTD', isActive: true, createdAt: nowIso },
      { id: 'emp_demo_drv2', name: 'Suresh Naik', role: 'Driver', designation: 'Driver', mobile: '+919800000102', dlNo: 'OD05202000222', salary: 18500, status: 'Active', companyName: 'OMM MAA LOGIVENTURE PVT LTD', isActive: true, createdAt: nowIso },
      { id: 'emp_demo_drv3', name: 'Mahesh Rout', role: 'Driver', designation: 'Driver', mobile: '+919800000103', dlNo: 'OD05202000333', salary: 17500, status: 'Active', companyName: 'OMM MAA TRANSPORT', isActive: true, createdAt: nowIso },
      { id: 'emp_demo_hlp1', name: 'Bikash Das', role: 'Helper', designation: 'Helper', mobile: '+919800000104', salary: 11000, status: 'Active', companyName: 'OMM MAA LOGIVENTURE PVT LTD', isActive: true, createdAt: nowIso },
      { id: 'emp_demo_mgr1', name: 'Rajesh Mandal', role: 'Manager', designation: 'Fleet Manager', mobile: '+919800000105', salary: 38000, status: 'Active', companyName: 'OMM MAA LOGIVENTURE PVT LTD', isActive: true, createdAt: nowIso },
      { id: 'emp_demo_mgr2', name: 'Lata Behera', role: 'Manager', designation: 'Operations Manager', mobile: '+919800000106', salary: 35000, status: 'Active', companyName: 'OMM MAA TRANSPORT', isActive: true, createdAt: nowIso }
    ];
    await writeRecords('employees', employees);

    // 4. Plants (3) & Depos (3)
    step('Seeding Plants & Reliance Depos...');
    const plants = [
      { id: 'plt_demo_1', plantCode: '1202', plantName: 'PARADEEP TERMINAL', location: 'Paradeep, Odisha', companyId: 'com_demo_omlv', companyName: 'OMM MAA LOGIVENTURE PVT LTD', subCompanyName: 'BPCL PARADEEP', isActive: true, createdAt: nowIso },
      { id: 'plt_demo_2', plantCode: '1305', plantName: 'JATNI DEPOT', location: 'Jatni, Odisha', companyId: 'com_demo_omlv', companyName: 'OMM MAA LOGIVENTURE PVT LTD', subCompanyName: 'HPCL KCCL', isActive: true, createdAt: nowIso },
      { id: 'plt_demo_3', plantCode: '1408', plantName: 'RELIANCE JAMNAGAR', location: 'Jamnagar, Gujarat', companyId: 'com_demo_omt', companyName: 'OMM MAA TRANSPORT', subCompanyName: 'RELIANCE', isActive: true, createdAt: nowIso }
    ];
    const depos = [
      { id: 'dep_demo_1', fromDepo: 'Paradeep', toDepo: 'Cuttack', rtkm: 185, company: 'RELIANCE', isActive: true, createdAt: nowIso },
      { id: 'dep_demo_2', fromDepo: 'Paradeep', toDepo: 'Bhubaneswar', rtkm: 210, company: 'RELIANCE', isActive: true, createdAt: nowIso },
      { id: 'dep_demo_3', fromDepo: 'Jatni', toDepo: 'Berhampur', rtkm: 340, company: 'RELIANCE', isActive: true, createdAt: nowIso }
    ];
    await writeRecords('plants', plants);
    await writeRecords('depos', depos);

    // 5. RO Master (4)
    step('Seeding RO Master...');
    const ros = [
      { id: 'ro_demo_1', roCode: 'RO1001', roName: 'MAA TARINI FILLING', location: 'Cuttack', rtkm: 180, plantId: 'plt_demo_1', plantName: 'PARADEEP TERMINAL', companyName: 'OMM MAA LOGIVENTURE PVT LTD', subCompanyName: 'BPCL PARADEEP', isActive: true, createdAt: nowIso },
      { id: 'ro_demo_2', roCode: 'RO1002', roName: 'SHREE RAM PETROLEUM', location: 'Bhubaneswar', rtkm: 215, plantId: 'plt_demo_1', plantName: 'PARADEEP TERMINAL', companyName: 'OMM MAA LOGIVENTURE PVT LTD', subCompanyName: 'BPCL PARADEEP', isActive: true, createdAt: nowIso },
      { id: 'ro_demo_3', roCode: 'RO1003', roName: 'KCCL HIGHWAY HUB', location: 'Khordha', rtkm: 145, plantId: 'plt_demo_2', plantName: 'JATNI DEPOT', companyName: 'OMM MAA LOGIVENTURE PVT LTD', subCompanyName: 'HPCL KCCL', isActive: true, createdAt: nowIso },
      { id: 'ro_demo_4', roCode: 'RO1004', roName: 'RELIANCE EXPRESS RO', location: 'Balasore', rtkm: 290, plantId: 'plt_demo_3', plantName: 'RELIANCE JAMNAGAR', companyName: 'OMM MAA TRANSPORT', subCompanyName: 'RELIANCE', isActive: true, createdAt: nowIso }
    ];
    await writeRecords('ros', ros);

    // 6. TT Master (4)
    step('Seeding TT Master Fleet...');
    const tts = [
      { id: 'tt_demo_1', ttNumber: 'OD05AK5477', capacityKL: 24, wheels: 12, mileage: 4.5, manufacturer: 'ASHOK LEYLAND', engineNo: 'ALENG1001', chassisNo: 'ALCHS1001', companyId: 'com_demo_omlv', companyName: 'OMM MAA LOGIVENTURE PVT LTD', companyCode: 'OMLV', subCompanyId: 'sub_demo_bpcl_p', subCompanyName: 'BPCL PARADEEP', driverId: 'emp_demo_drv1', driverName: 'Ramesh Behera', driverMobile: '+919800000101', managerId: 'emp_demo_mgr1', managerName: 'Rajesh Mandal', plantId: 'plt_demo_1', plantName: 'PARADEEP TERMINAL', status: 'Active', isActive: true, createdAt: nowIso },
      { id: 'tt_demo_2', ttNumber: 'OD05AM5677', capacityKL: 20, wheels: 10, mileage: 4.8, manufacturer: 'TATA MOTORS', engineNo: 'TTENG1002', chassisNo: 'TTCHS1002', companyId: 'com_demo_omlv', companyName: 'OMM MAA LOGIVENTURE PVT LTD', companyCode: 'OMLV', subCompanyId: 'sub_demo_hpcl_k', subCompanyName: 'HPCL KCCL', driverId: 'emp_demo_drv2', driverName: 'Suresh Naik', driverMobile: '+919800000102', managerId: 'emp_demo_mgr1', managerName: 'Rajesh Mandal', plantId: 'plt_demo_2', plantName: 'JATNI DEPOT', status: 'Active', isActive: true, createdAt: nowIso },
      { id: 'tt_demo_3', ttNumber: 'OD05BK3477', capacityKL: 20, wheels: 10, mileage: 4.6, manufacturer: 'TATA ULTRA', engineNo: 'TTENG1003', chassisNo: 'TTCHS1003', companyId: 'com_demo_omt', companyName: 'OMM MAA TRANSPORT', companyCode: 'OMT', subCompanyId: 'sub_demo_rel', subCompanyName: 'RELIANCE', driverId: 'emp_demo_drv3', driverName: 'Mahesh Rout', driverMobile: '+919800000103', managerId: 'emp_demo_mgr2', managerName: 'Lata Behera', plantId: 'plt_demo_3', plantName: 'RELIANCE JAMNAGAR', status: 'Active', isActive: true, createdAt: nowIso },
      { id: 'tt_demo_4', ttNumber: 'OD05L3877', capacityKL: 14, wheels: 6, mileage: 5.2, manufacturer: 'ASHOK LEYLAND', engineNo: 'ALENG1004', chassisNo: 'ALCHS1004', companyId: 'com_demo_bgr', companyName: 'BAL GOPAL ROADWAYS', companyCode: 'BGR', subCompanyId: 'sub_demo_bgr_b', subCompanyName: 'BPCL PARADEEP', driverId: '', driverName: '', driverMobile: '', managerId: 'emp_demo_mgr1', managerName: 'Rajesh Mandal', plantId: 'plt_demo_1', plantName: 'PARADEEP TERMINAL', status: 'Active', isActive: true, createdAt: nowIso }
    ];
    await writeRecords('tts', tts);

    // 7. Customers (3), Vendors (3) & Petrol Pumps (3)
    step('Seeding Customers, Vendors & Petrol Pumps...');
    const customers = [
      { id: 'cus_demo_1', name: 'BPCL Regional Office', code: 'CUST-BPCL', contactPerson: 'Amit Verma', mobile: '+919800000201', city: 'Bhubaneswar', gstNo: '21AABCB1234F1Z5', isActive: true, createdAt: nowIso },
      { id: 'cus_demo_2', name: 'HPCL Terminal Corp', code: 'CUST-HPCL', contactPerson: 'Sneha Roy', mobile: '+919800000202', city: 'Paradeep', gstNo: '21AABCH5678F1Z2', isActive: true, createdAt: nowIso },
      { id: 'cus_demo_3', name: 'Reliance Industries Retail', code: 'CUST-REL', contactPerson: 'Vikram Patel', mobile: '+919800000203', city: 'Cuttack', gstNo: '21AABCR9012F1Z9', isActive: true, createdAt: nowIso }
    ];
    const vendors = [
      { id: 'ven_demo_garage', name: 'Shree Sai Diesel Garage', category: 'Garage Workshop', type: 'Garage', contactPerson: 'Gopal Nayak', mobile: '+919800000301', city: 'Paradeep', balance: 42500, isActive: true, createdAt: nowIso },
      { id: 'ven_demo_spare', name: 'Kalinga Auto Spares', category: 'Spare Parts Store', type: 'Spare Parts', contactPerson: 'Ranjan Sahoo', mobile: '+919800000302', city: 'Cuttack', balance: 28000, isActive: true, createdAt: nowIso },
      { id: 'ven_demo_pump', name: 'Highway Star Fuel Station', category: 'Petrol Pump', type: 'Petrol Pump', contactPerson: 'Manoj Panda', mobile: '+919800000303', city: 'Paradeep', balance: 64200, isActive: true, createdAt: nowIso }
    ];
    const petrolPumps = [
      { id: 'pmp_demo_1', pumpId: 'PUMP-01', pumpName: 'Highway Star Fuel Station', name: 'Highway Star Fuel Station', vendorId: 'ven_demo_pump', location: 'Paradeep Bypass', contactNumber: '+919800000303', dieselPrice: 92.4, ureaPrice: 720, creditFacility: 'Yes (30 Days)', status: 'Active', isActive: true, createdAt: nowIso },
      { id: 'pmp_demo_2', pumpId: 'PUMP-02', pumpName: 'Kalinga Petroleum Hub', name: 'Kalinga Petroleum Hub', location: 'Cuttack NH-16', contactNumber: '+919800000304', dieselPrice: 91.9, ureaPrice: 710, creditFacility: 'Yes (15 Days)', status: 'Active', isActive: true, createdAt: nowIso },
      { id: 'pmp_demo_3', pumpId: 'PUMP-03', pumpName: 'Utkal Express Fuel', name: 'Utkal Express Fuel', location: 'Jatni Crossing', contactNumber: '+919800000305', dieselPrice: 92.1, ureaPrice: 730, creditFacility: 'Cash / Card', status: 'Active', isActive: true, createdAt: nowIso }
    ];
    await writeRecords('customers', customers);
    await writeRecords('vendors', vendors);
    await writeRecords('petrolPumps', petrolPumps);

    // 8. Ledgers (4) & Freight Rates (4)
    step('Seeding Ledgers & Freight Rates...');
    const ledgers = [
      { id: 'ldg_demo_1', name: 'BPCL Regional Office', category: 'Customer', openingBalance: 250000, debit: 420000, credit: 300000, closingBalance: 370000, isActive: true, createdAt: nowIso },
      { id: 'ldg_demo_2', name: 'Highway Star Fuel Station', category: 'Vendor (Pump)', openingBalance: 40000, debit: 120000, credit: 95800, closingBalance: 64200, isActive: true, createdAt: nowIso },
      { id: 'ldg_demo_3', name: 'Shree Sai Diesel Garage', category: 'Vendor (Garage)', openingBalance: 15000, debit: 55000, credit: 27500, closingBalance: 42500, isActive: true, createdAt: nowIso },
      { id: 'ldg_demo_4', name: 'Kalinga Auto Spares', category: 'Vendor (Spare)', openingBalance: 10000, debit: 38000, credit: 20000, closingBalance: 28000, isActive: true, createdAt: nowIso }
    ];
    const freightRates = [
      { id: 'fr_demo_1', companyName: 'OMM MAA LOGIVENTURE PVT LTD', subCompanyName: 'BPCL PARADEEP', capacityKL: 24, distanceSlab: 'ABOVE 30KM', routeFrom: 'PARADEEP', routeTo: 'CUTTACK', ratePerKL: 4.85, isActive: true, createdAt: nowIso },
      { id: 'fr_demo_2', companyName: 'OMM MAA LOGIVENTURE PVT LTD', subCompanyName: 'HPCL KCCL', capacityKL: 20, distanceSlab: 'ABOVE 30KM', routeFrom: 'JATNI', routeTo: 'KHORDHA', ratePerKL: 5.1, isActive: true, createdAt: nowIso },
      { id: 'fr_demo_3', companyName: 'OMM MAA TRANSPORT', subCompanyName: 'RELIANCE', capacityKL: 20, distanceSlab: 'BELOW 30KM', routeFrom: 'PARADEEP', routeTo: 'BHUBANESWAR', ratePerKL: 5.4, isActive: true, createdAt: nowIso },
      { id: 'fr_demo_4', companyName: 'BAL GOPAL ROADWAYS', subCompanyName: 'BPCL PARADEEP', capacityKL: 14, distanceSlab: 'ABOVE 30KM', routeFrom: 'PARADEEP', routeTo: 'BALASORE', ratePerKL: 4.95, isActive: true, createdAt: nowIso }
    ];
    await writeRecords('ledgers', ledgers);
    await writeRecords('freightRates', freightRates);

    // 9. TT Loadings (4)
    step('Seeding TT Loadings...');
    const ttLoadings = [
      { id: 'ld_demo_1', invoiceNo: 'INV-DEMO-101', shippingBillNo: 'SHP-101', loadingDate: today, companyName: 'OMM MAA LOGIVENTURE PVT LTD', subCompanyName: 'BPCL PARADEEP', ttNumber: 'OD05AK5477', capacityKL: 24, driverName: 'Ramesh Behera', driverMobile: '+919800000101', plantName: 'PARADEEP TERMINAL', roName: 'MAA TARINI FILLING', rtkm: 180, estimatedFreight: 20952, status: 'Dispatched', isActive: true, createdAt: nowIso },
      { id: 'ld_demo_2', invoiceNo: 'INV-DEMO-102', shippingBillNo: 'SHP-102', loadingDate: yesterday, companyName: 'OMM MAA LOGIVENTURE PVT LTD', subCompanyName: 'HPCL KCCL', ttNumber: 'OD05AM5677', capacityKL: 20, driverName: 'Suresh Naik', driverMobile: '+919800000102', plantName: 'JATNI DEPOT', roName: 'KCCL HIGHWAY HUB', rtkm: 145, estimatedFreight: 14790, status: 'Delivered', isActive: true, createdAt: nowIso },
      { id: 'ld_demo_3', invoiceNo: 'INV-DEMO-103', shippingBillNo: 'SHP-103', loadingDate: twoDaysAgo, companyName: 'OMM MAA TRANSPORT', subCompanyName: 'RELIANCE', ttNumber: 'OD05BK3477', capacityKL: 20, driverName: 'Mahesh Rout', driverMobile: '+919800000103', plantName: 'RELIANCE JAMNAGAR', roName: 'RELIANCE EXPRESS RO', rtkm: 290, estimatedFreight: 31320, status: 'Delivered', isActive: true, createdAt: nowIso },
      { id: 'ld_demo_4', invoiceNo: 'INV-DEMO-104', shippingBillNo: 'SHP-104', loadingDate: threeDaysAgo, companyName: 'BAL GOPAL ROADWAYS', subCompanyName: 'BPCL PARADEEP', ttNumber: 'OD05L3877', capacityKL: 14, driverName: 'Ramesh Behera', driverMobile: '+919800000101', plantName: 'PARADEEP TERMINAL', roName: 'SHREE RAM PETROLEUM', rtkm: 215, estimatedFreight: 14899, status: 'Delivered', isActive: true, createdAt: nowIso }
    ];
    await writeRecords('ttLoadings', ttLoadings);

    // 10. Fuel Requests, Pump Dispatches & Price Revisions
    step('Seeding Fuel Requests & Pump Dispatches...');
    const fuelRequests = [
      { id: 'frq_demo_1', date: today, ttNumber: 'OD05AK5477', pumpId: 'pmp_demo_1', pumpName: 'Highway Star Fuel Station', managerName: 'Rajesh Mandal', hsdLitres: 120, hsdRate: 92.4, hsdAmount: 11088, ureaLitres: 1, ureaAmount: 720, totalAmount: 11808, status: 'Pending Admin Pass', isActive: true, createdAt: nowIso },
      { id: 'frq_demo_2', date: yesterday, ttNumber: 'OD05AM5677', pumpId: 'pmp_demo_2', pumpName: 'Kalinga Petroleum Hub', managerName: 'Rajesh Mandal', hsdLitres: 100, hsdRate: 91.9, hsdAmount: 9190, ureaLitres: 0, ureaAmount: 0, totalAmount: 9190, status: 'Passed', isActive: true, createdAt: nowIso },
      { id: 'frq_demo_3', date: twoDaysAgo, ttNumber: 'OD05BK3477', pumpId: 'pmp_demo_3', pumpName: 'Utkal Express Fuel', managerName: 'Lata Behera', hsdLitres: 150, hsdRate: 92.1, hsdAmount: 13815, ureaLitres: 1, ureaAmount: 730, totalAmount: 14545, status: 'Passed', isActive: true, createdAt: nowIso }
    ];
    const pumpPriceRevisions = [
      { id: 'ppr_demo_1', pumpName: 'Highway Star Fuel Station', previousDiesel: 91.8, newDiesel: 92.4, previousUrea: 700, newUrea: 720, changedBy: 'Manoj Panda', changeDate: today, status: 'Pending Admin Approval', isActive: true, createdAt: nowIso },
      { id: 'ppr_demo_2', pumpName: 'Kalinga Petroleum Hub', previousDiesel: 91.5, newDiesel: 91.9, previousUrea: 710, newUrea: 710, changedBy: 'Pump Manager', changeDate: yesterday, status: 'Approved', isActive: true, createdAt: nowIso }
    ];
    await writeRecords('fuelRequests', fuelRequests);
    await writeRecords('pumpFuelDispatches', fuelRequests);
    await writeRecords('pumpPriceRevisions', pumpPriceRevisions);

    // 11. Tolls (4)
    step('Seeding Toll Transactions...');
    const tollTransactions = [
      { id: 'tol_demo_1', ttId: 'tt_demo_1', ttNumber: 'OD05AK5477', date: today, plazaName: 'Manguli Toll Plaza', amount: 485, companyName: 'OMM MAA LOGIVENTURE PVT LTD', status: 'Verified', isActive: true, createdAt: nowIso },
      { id: 'tol_demo_2', ttId: 'tt_demo_2', ttNumber: 'OD05AM5677', date: yesterday, plazaName: 'Gudipada Toll Plaza', amount: 340, companyName: 'OMM MAA LOGIVENTURE PVT LTD', status: 'Verified', isActive: true, createdAt: nowIso },
      { id: 'tol_demo_3', ttId: 'tt_demo_3', ttNumber: 'OD05BK3477', date: twoDaysAgo, plazaName: 'Panikoli Toll Plaza', amount: 520, companyName: 'OMM MAA TRANSPORT', status: 'Verified', isActive: true, createdAt: nowIso },
      { id: 'tol_demo_4', ttId: 'tt_demo_4', ttNumber: 'OD05L3877', date: threeDaysAgo, plazaName: 'Pahala Toll Plaza', amount: 275, companyName: 'BAL GOPAL ROADWAYS', status: 'Verified', isActive: true, createdAt: nowIso }
    ];
    await writeRecords('tollTransactions', tollTransactions);

    // 12. EMIs (3), Payments Received (3), Vendor Disbursements (3)
    step('Seeding Accounts (EMIs, Payments & Disbursements)...');
    const emis = [
      { id: 'emi_demo_1', emiId: 'EMI-2026-001', ttNumber: 'OD05AK5477', companyName: 'OMM MAA LOGIVENTURE PVT LTD', subCompanyName: 'BPCL PARADEEP', financerName: 'HDFC Vehicle Finance', loanAccountNumber: '30291823901', loanAmount: 3850000, emiAmount: 78500, totalEmi: 48, emiDueDate: 10, startDate: '2025-01-10', endDate: '2029-01-10', status: 'Active', isActive: true, createdAt: nowIso },
      { id: 'emi_demo_2', emiId: 'EMI-2026-002', ttNumber: 'OD05AM5677', companyName: 'OMM MAA LOGIVENTURE PVT LTD', subCompanyName: 'HPCL KCCL', financerName: 'ICICI Commercial', loanAccountNumber: '502000881921', loanAmount: 3200000, emiAmount: 65000, totalEmi: 48, emiDueDate: 15, startDate: '2025-03-15', endDate: '2029-03-15', status: 'Active', isActive: true, createdAt: nowIso },
      { id: 'emi_demo_3', emiId: 'EMI-2026-003', ttNumber: 'OD05BK3477', companyName: 'OMM MAA TRANSPORT', subCompanyName: 'RELIANCE', financerName: 'Axis Fleet Loans', loanAccountNumber: '91402001182', loanAmount: 2900000, emiAmount: 59000, totalEmi: 48, emiDueDate: 20, startDate: '2025-06-20', endDate: '2029-06-20', status: 'Active', isActive: true, createdAt: nowIso }
    ];
    const paymentsReceived = [
      { id: 'pay_demo_1', date: today, customerName: 'BPCL Regional Office', companyName: 'OMM MAA LOGIVENTURE PVT LTD', toAccount: 'STATE BANK OF INDIA', paymentMode: 'RTGS', utr: 'UTR20261201A', amount: 185000, remarks: `Freight settlement ${monthStr}`, isActive: true, createdAt: nowIso },
      { id: 'pay_demo_2', date: yesterday, customerName: 'HPCL Terminal Corp', companyName: 'OMM MAA LOGIVENTURE PVT LTD', toAccount: 'STATE BANK OF INDIA', paymentMode: 'NEFT', utr: 'UTR20261202B', amount: 112000, remarks: 'Partial invoice clearance', isActive: true, createdAt: nowIso },
      { id: 'pay_demo_3', date: twoDaysAgo, customerName: 'Reliance Industries Retail', companyName: 'OMM MAA TRANSPORT', toAccount: 'HDFC BANK', paymentMode: 'RTGS', utr: 'UTR20261203C', amount: 145000, remarks: 'Monthly freight payout', isActive: true, createdAt: nowIso }
    ];
    const vendorDisbursements = [
      { id: 'dis_demo_1', date: today, vendorName: 'Highway Star Fuel Station', fromAccount: 'STATE BANK OF INDIA', paymentMode: 'NEFT', utr: 'DIS20261201X', amount: 45000, remarks: 'Diesel bill clearance', isActive: true, createdAt: nowIso },
      { id: 'dis_demo_2', date: yesterday, vendorName: 'Shree Sai Diesel Garage', fromAccount: 'HDFC BANK', paymentMode: 'UPI', utr: 'DIS20261202Y', amount: 18500, remarks: 'Repair job settlement', isActive: true, createdAt: nowIso },
      { id: 'dis_demo_3', date: twoDaysAgo, vendorName: 'Kalinga Auto Spares', fromAccount: 'STATE BANK OF INDIA', paymentMode: 'NEFT', utr: 'DIS20261203Z', amount: 12000, remarks: 'Spare parts bill', isActive: true, createdAt: nowIso }
    ];
    await writeRecords('emis', emis);
    await writeRecords('paymentsReceived', paymentsReceived);
    await writeRecords('vendorDisbursements', vendorDisbursements);

    // 13. Garage Repair Jobs (3) & Spare Parts Sales (3)
    step('Seeding Garage & Spare Parts...');
    const garageJobs = [
      { id: 'gar_demo_1', jobNo: 'JOB-101', date: today, ttNumber: 'OD05AK5477', vendorName: 'Shree Sai Diesel Garage', workDescription: 'Brake liner & hub greasing', totalAmount: 14500, status: 'Pending Admin Pass', isActive: true, createdAt: nowIso },
      { id: 'gar_demo_2', jobNo: 'JOB-102', date: yesterday, ttNumber: 'OD05AM5677', vendorName: 'Shree Sai Diesel Garage', workDescription: 'Clutch plate overhaul', totalAmount: 22000, status: 'Passed', isActive: true, createdAt: nowIso },
      { id: 'gar_demo_3', jobNo: 'JOB-103', date: twoDaysAgo, ttNumber: 'OD05BK3477', vendorName: 'Shree Sai Diesel Garage', workDescription: 'Leaf spring replacement', totalAmount: 8500, status: 'Passed', isActive: true, createdAt: nowIso }
    ];
    const spareSales = [
      { id: 'spr_demo_1', billNo: 'SPR-201', date: today, ttNumber: 'OD05AK5477', vendorName: 'Kalinga Auto Spares', itemName: 'Air & Oil Filter Kit', qty: 2, totalAmount: 6400, status: 'Pending Admin Pass', isActive: true, createdAt: nowIso },
      { id: 'spr_demo_2', billNo: 'SPR-202', date: yesterday, ttNumber: 'OD05AM5677', vendorName: 'Kalinga Auto Spares', itemName: 'Rear Brake Shoe Set', qty: 1, totalAmount: 9800, status: 'Passed', isActive: true, createdAt: nowIso },
      { id: 'spr_demo_3', billNo: 'SPR-203', date: twoDaysAgo, ttNumber: 'OD05BK3477', vendorName: 'Kalinga Auto Spares', itemName: 'Radiator Hose & Belt', qty: 1, totalAmount: 3200, status: 'Passed', isActive: true, createdAt: nowIso }
    ];
    await writeRecords('garageRepairJobs', garageJobs);
    await writeRecords('sparePartsSales', spareSales);

    // 14. Tyres, Batteries, Mobil Oil
    step('Seeding Tyres, Batteries & Mobil Oil...');
    const tyreCatalog = [
      { id: 'tcat_demo_1', brand: 'MRF', model: 'Steel Muscle S3K4', size: '295/90R20', price: 24500, isActive: true, createdAt: nowIso },
      { id: 'tcat_demo_2', brand: 'Apollo', model: 'EnduRace RD', size: '295/90R20', price: 23200, isActive: true, createdAt: nowIso },
      { id: 'tcat_demo_3', brand: 'CEAT', model: 'Winmile X3', size: '10.00R20', price: 21800, isActive: true, createdAt: nowIso }
    ];
    const tyres = [
      { id: 'tyr_demo_1', serialNo: 'MRF-2026-001', brand: 'MRF', size: '295/90R20', ttNumber: 'OD05AK5477', position: 'FL', status: 'Fitted', purchaseDate: threeDaysAgo, cost: 24500, isActive: true, createdAt: nowIso },
      { id: 'tyr_demo_2', serialNo: 'APL-2026-002', brand: 'Apollo', size: '295/90R20', ttNumber: 'OD05AM5677', position: 'FR', status: 'Fitted', purchaseDate: twoDaysAgo, cost: 23200, isActive: true, createdAt: nowIso },
      { id: 'tyr_demo_3', serialNo: 'CET-2026-003', brand: 'CEAT', size: '10.00R20', ttNumber: '', position: 'Stock', status: 'In Stock', purchaseDate: yesterday, cost: 21800, isActive: true, createdAt: nowIso }
    ];
    const batteries = [
      { id: 'bat_demo_1', serialNo: 'EXD-9901', brand: 'Exide', capacity: '150 Ah', ttNumber: 'OD05AK5477', purchaseDate: threeDaysAgo, warrantyMonths: 24, cost: 11800, status: 'Active', isActive: true, createdAt: nowIso },
      { id: 'bat_demo_2', serialNo: 'AMR-9902', brand: 'Amaron', capacity: '150 Ah', ttNumber: 'OD05AM5677', purchaseDate: twoDaysAgo, warrantyMonths: 24, cost: 12200, status: 'Active', isActive: true, createdAt: nowIso },
      { id: 'bat_demo_3', serialNo: 'EXD-9903', brand: 'Exide', capacity: '180 Ah', ttNumber: 'OD05BK3477', purchaseDate: yesterday, warrantyMonths: 30, cost: 14500, status: 'Active', isActive: true, createdAt: nowIso }
    ];
    const mobilDrums = [
      { id: 'mob_demo_1', drumNo: 'DRM-001', brand: 'Castrol CRB Turbomax', capacityLtr: 210, remainingLtr: 150, ratePerLtr: 310, status: 'Active', isActive: true, createdAt: nowIso },
      { id: 'mob_demo_2', drumNo: 'DRM-002', brand: 'Servo Pride XL', capacityLtr: 210, remainingLtr: 190, ratePerLtr: 295, status: 'Active', isActive: true, createdAt: nowIso },
      { id: 'mob_demo_3', drumNo: 'DRM-003', brand: 'Gulf Superfleet', capacityLtr: 210, remainingLtr: 210, ratePerLtr: 288, status: 'Full', isActive: true, createdAt: nowIso }
    ];
    await writeRecords('tyreMasterCatalog', tyreCatalog);
    await writeRecords('tyres', tyres);
    await writeRecords('batteries', batteries);
    await writeRecords('mobilDrums', mobilDrums);

    // 15. Driver Expenses (3), TT Documents (3) & Generic Page Collections
    step('Seeding Driver Expenses, Documents & Compliance Records...');
    const driverExpenses = [
      { id: 'dexp_demo_1', date: today, ttNumber: 'OD05AK5477', driverName: 'Ramesh Behera', category: 'Trip Bhatta', amount: 1500, remarks: 'Paradeep-Cuttack trip', status: 'Approved', isActive: true, createdAt: nowIso },
      { id: 'dexp_demo_2', date: yesterday, ttNumber: 'OD05AM5677', driverName: 'Suresh Naik', category: 'Advance', amount: 2500, remarks: 'Route advance', status: 'Approved', isActive: true, createdAt: nowIso },
      { id: 'dexp_demo_3', date: twoDaysAgo, ttNumber: 'OD05BK3477', driverName: 'Mahesh Rout', category: 'Parking', amount: 450, remarks: 'Night halt parking', status: 'Pending', isActive: true, createdAt: nowIso }
    ];
    const ttDocuments = [
      { id: 'doc_demo_1', ttNumber: 'OD05AK5477', docType: 'Insurance', policyNo: 'INS-5477-26', expiryDate: isoDaysAgo(-45), status: 'Valid', isActive: true, createdAt: nowIso },
      { id: 'doc_demo_2', ttNumber: 'OD05AM5677', docType: 'Fitness Certificate', policyNo: 'FIT-5677-26', expiryDate: isoDaysAgo(-12), status: 'Expiring Soon', isActive: true, createdAt: nowIso },
      { id: 'doc_demo_3', ttNumber: 'OD05BK3477', docType: 'National Permit', policyNo: 'NP-3477-26', expiryDate: isoDaysAgo(-90), status: 'Valid', isActive: true, createdAt: nowIso }
    ];
    const genericExtras = [
      { id: 'gen_demo_1', title: 'Sample Record 1', date: today, companyName: 'OMM MAA LOGIVENTURE PVT LTD', amount: 12500, status: 'Active', remarks: 'Dummy test entry 1', isActive: true, createdAt: nowIso },
      { id: 'gen_demo_2', title: 'Sample Record 2', date: yesterday, companyName: 'OMM MAA TRANSPORT', amount: 8400, status: 'Active', remarks: 'Dummy test entry 2', isActive: true, createdAt: nowIso },
      { id: 'gen_demo_3', title: 'Sample Record 3', date: twoDaysAgo, companyName: 'BAL GOPAL ROADWAYS', amount: 6200, status: 'Active', remarks: 'Dummy test entry 3', isActive: true, createdAt: nowIso }
    ];
    await writeRecords('driverExpenses', driverExpenses);
    await writeRecords('ttDocuments', ttDocuments);
    await writeRecords('page_commercial_taxes', genericExtras);
    await writeRecords('page_managing_director_drawings', genericExtras);
    await writeRecords('page_office_expenses', genericExtras);
    await writeRecords('page_rto_fines', genericExtras);
    await writeRecords('page_statutory_paperwork', genericExtras);

    step('Dummy data loaded successfully (WhatsApp & Maintenance chats left clean).');
    return { success: true };
  }
};
