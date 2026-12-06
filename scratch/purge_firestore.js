import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, deleteDoc, doc, writeBatch } from 'firebase/firestore';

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

// Collections that MUST be emptied for clean slate
const COLLECTIONS_TO_PURGE = [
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
  'workOrders',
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
  'salaryRates'
];

async function purgeCollections() {
  console.log(`Starting Firestore purge on project ${firebaseConfig.projectId}...`);

  // Dynamically load PAGES_CONFIG to include all page_* collections
  const { PAGES_CONFIG } = await import('../src/data/pagesConfig.js');
  const allTargetCollections = new Set(COLLECTIONS_TO_PURGE);

  Object.keys(PAGES_CONFIG).forEach(pageId => {
    const colName = `page_${pageId.replace(/-/g, '_')}`;
    allTargetCollections.add(colName);
  });

  let totalDeleted = 0;

  for (const colName of allTargetCollections) {
    try {
      const colRef = collection(db, colName);
      const snapshot = await getDocs(colRef);

      if (snapshot.size > 0) {
        console.log(`Purging ${snapshot.size} docs from '${colName}'...`);
        // Delete in batches of 400
        const docs = snapshot.docs;
        for (let i = 0; i < docs.length; i += 400) {
          const chunk = docs.slice(i, i + 400);
          const batch = writeBatch(db);
          chunk.forEach(d => batch.delete(d.ref));
          await batch.commit();
          totalDeleted += chunk.length;
        }
        console.log(`✓ '${colName}' is now completely empty (0 docs).`);
      }
    } catch (err) {
      console.warn(`Could not purge ${colName}:`, err.message);
    }
  }

  console.log(`=== PURGE COMPLETE: Deleted ${totalDeleted} documents across all operational collections ===`);
}

purgeCollections().then(() => {
  console.log('Finished successfully.');
  process.exit(0);
}).catch(err => {
  console.error('Purge error:', err);
  process.exit(1);
});
