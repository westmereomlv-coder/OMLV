import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, deleteDoc, doc } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID,
  measurementId: process.env.VITE_FIREBASE_MEASUREMENT_ID
};

console.log('Connecting to project:', firebaseConfig.projectId);
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function checkCollections() {
  const collectionNames = [
    'plants',
    'tts',
    'ttLoadings',
    'loadings',
    'repairJobs',
    'garageJobs',
    'garages',
    'spareSales',
    'spareVendors',
    'spares',
    'pumps',
    'pumpIndents',
    'petrolPumps',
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
    'tolls',
    'tollTransactions',
    'employees',
    'customers',
    'ros',
    'vendors',
    'companies',
    'subCompanies',
    'users'
  ];

  for (const name of collectionNames) {
    try {
      const colRef = collection(db, name);
      const snap = await getDocs(colRef);
      if (snap.size > 0) {
        console.log(`Collection '${name}': ${snap.size} documents`);
      }
    } catch (err) {
      console.warn(`Error reading ${name}:`, err.message);
    }
  }
}

checkCollections().then(() => {
  console.log('Done checking!');
  process.exit(0);
}).catch(err => {
  console.error('Failed:', err);
  process.exit(1);
});
