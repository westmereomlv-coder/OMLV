import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';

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

async function inspectData() {
  const pumps = await getDocs(collection(db, 'petrolPumps'));
  console.log('Pumps count:', pumps.size);
  pumps.forEach(d => console.log('Pump:', d.id, d.data().name, d.data().outstanding || d.data().pendingAmount));

  const emis = await getDocs(collection(db, 'emis'));
  console.log('EMIs count:', emis.size);
  emis.forEach(d => console.log('EMI:', d.id, d.data().ttNumber, d.data().emiAmount, d.data().currentMonthStatus));
}

inspectData().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
