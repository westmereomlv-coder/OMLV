import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';
import { dashboardService } from '../src/services/dashboardService.js';
import { garageService } from '../src/services/garageService.js';
import { spareService } from '../src/services/spareService.js';
import { roService } from '../src/services/roService.js';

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

async function verifyZeroState() {
  const [dash, gMet, sMet, ros] = await Promise.all([
    dashboardService.getDashboardMetrics(),
    garageService.getGarageMetrics(),
    spareService.getSpareMetrics(),
    roService.listROs()
  ]);

  const liveGaragePending = Number(gMet?.pendingPayment || 0);
  const liveSparePending = Number(sMet?.pendingPayment || 0);
  const totalVendorRemaining = liveGaragePending + liveSparePending;

  const liveExpenses = [
    Number(dash?.expenses?.fuel || 0),
    Number(dash?.expenses?.driver || 0),
    Number(gMet?.totalBilling || 0) + Number(sMet?.totalBilling || 0),
    Number(dash?.tolls?.totalAmount || 0),
    Number(dash?.expenses?.finance || 0),
    Number(dash?.expenses?.vehicle || 0),
    Number(dash?.expenses?.admin || 0),
    Number(dash?.expenses?.fines || 0),
    Number(dash?.expenses?.tax || 0),
    Number(dash?.expenses?.paperwork || 0),
    Number(dash?.expenses?.personal || 0)
  ];
  const totalExpenseOutflow = liveExpenses.reduce((a, b) => a + b, 0);

  console.log('=== VERIFICATION OF LIVE DASHBOARD METRICS ===');
  console.log('1. Gross Revenue: ₹', Number(dash?.loadings?.totalFreightRevenue || 0));
  console.log('2. Actual Received: ₹', Number(dash?.accounts?.totalReceived || 0));
  console.log('3. Total Expense Outflow: ₹', totalExpenseOutflow);
  console.log('4. Credit Outstanding: ₹', totalVendorRemaining);
  console.log('5. Net Operating Profit: ₹', (Number(dash?.loadings?.totalFreightRevenue || 0) - totalExpenseOutflow - totalVendorRemaining));
  console.log('6. RO Master Count:', ros.length);
  console.log('=== VERIFICATION END ===');
}

verifyZeroState().then(() => {
  process.exit(0);
}).catch(err => {
  console.error(err);
  process.exit(1);
});
