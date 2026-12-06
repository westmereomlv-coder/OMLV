import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, writeBatch } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID,
  measurementId: process.env.VITE_FIREBASE_MEASUREMENT_ID
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// Complete set of all operational collections from all services + page configs
const TARGET_PURGE_LIST = [
  'garageRepairJobs',
  'sparePartsSales',
  'pumpFuelDispatches',
  'batteryExpenses',
  'tyreExpenses',
  'maintenanceLogs',
  'workAllocations',
  'workOrders',
  'vehicleKhataEdits',
  'ttHistory',
  'companyAccounts',
  'imports',
  'ros', // Explicitly requested by user: "also ro master many data is coming so reset it also"
  'plants',
  'tts',
  'ttLoadings',
  'loadings',
  'petrolPumps',
  'pumpIndents',
  'repairJobs',
  'garageJobs',
  'garages',
  'spares',
  'spareSales',
  'spareVendors',
  'driverExpenses',
  'maintenanceEntries',
  'paymentsReceived',
  'creditBills',
  'vendorDisbursements',
  'companyLedgers',
  'vehicleLedgerData',
  'emis',
  'tyres',
  'batteries',
  'mobilDrums',
  'mobilStockIn',
  'mobilStockOut',
  'employees',
  'tolls',
  'tollTransactions',
  'customers',
  'vendors',
  'ledgers',
  'salaryRates',
  'page_commercial_taxes',
  'page_managing_director_drawings',
  'page_office_expenses',
  'page_rto_fines',
  'page_statutory_paperwork'
];

async function runComprehensivePurge() {
  console.log(`Starting comprehensive purge on Firestore project: ${firebaseConfig.projectId}...`);

  // Dynamically load PAGES_CONFIG to include all page_* collections
  const { PAGES_CONFIG } = await import('../src/data/pagesConfig.js');
  const allCollections = new Set(TARGET_PURGE_LIST);

  Object.keys(PAGES_CONFIG).forEach(pageId => {
    allCollections.add(`page_${pageId.replace(/-/g, '_')}`);
  });

  let totalDeleted = 0;

  for (const colName of allCollections) {
    try {
      const colRef = collection(db, colName);
      const snap = await getDocs(colRef);

      if (snap.size > 0) {
        console.log(`Deleting ${snap.size} docs from '${colName}'...`);
        const docs = snap.docs;
        for (let i = 0; i < docs.length; i += 400) {
          const chunk = docs.slice(i, i + 400);
          const batch = writeBatch(db);
          chunk.forEach(d => batch.delete(d.ref));
          await batch.commit();
          totalDeleted += chunk.length;
        }
        console.log(`✓ '${colName}' purged completely (0 docs).`);
      }
    } catch (err) {
      console.warn(`Error on ${colName}:`, err.message);
    }
  }

  console.log(`=== FULL PURGE FINISHED: Deleted ${totalDeleted} documents ===`);
}

runComprehensivePurge().then(() => {
  process.exit(0);
}).catch(err => {
  console.error('Fatal purge error:', err);
  process.exit(1);
});
