import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';

const env = (typeof import.meta !== 'undefined' && import.meta.env)
  ? import.meta.env
  : (typeof process !== 'undefined' && process.env ? process.env : {});

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || '',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: env.VITE_FIREBASE_APP_ID || '',
  measurementId: env.VITE_FIREBASE_MEASUREMENT_ID || ''
};

// Check if valid Firebase configuration is supplied
export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
  firebaseConfig.apiKey !== 'your_api_key_here' &&
  firebaseConfig.projectId &&
  firebaseConfig.projectId !== 'your_project_id'
);

let app = null;
let db = null;
let storage = null;
let auth = null;

if (isFirebaseConfigured) {
  try {
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
    db = getFirestore(app);
    storage = getStorage(app);
    auth = getAuth(app);
    console.info('[Firebase] Connected to project:', firebaseConfig.projectId);

    // Auto sign-in in background so request.auth is populated for Firestore rules
    signInWithEmailAndPassword(auth, 'admin@omlv.in', 'PUPU@7777').then(() => {
      console.info('[Firebase] Authenticated session established for cloud database sync.');
    }).catch(err => {
      console.warn('[Firebase] Background auth notice:', err.message);
    });
  } catch (err) {
    console.error('[Firebase] Initialization error:', err);
  }
} else {
  console.warn(
    '[Firebase] VITE_FIREBASE_* environment variables are missing or default. Operating in local persisted storage mode until .env is configured.'
  );
}

export { app, db, storage, auth };
