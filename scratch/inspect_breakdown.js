import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { dashboardService } from '../src/services/dashboardService.js';
import { garageService } from '../src/services/garageService.js';
import { spareService } from '../src/services/spareService.js';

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

async function inspectBreakdown() {
  const [dash, gMet, sMet] = await Promise.all([
    dashboardService.getDashboardMetrics(),
    garageService.getGarageMetrics(),
    spareService.getSpareMetrics()
  ]);

  console.log('--- DASHBOARD SERVICE EXPENSES ---');
  console.log(dash.expenses);
  console.log('--- GARAGE METRICS ---');
  console.log(gMet);
  console.log('--- SPARE METRICS ---');
  console.log(sMet);
}

inspectBreakdown().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
