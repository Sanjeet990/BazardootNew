import { initializeApp, getApps } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';

const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
const isPlaceholderKey = !apiKey || apiKey.startsWith('AIzaSyFakeKey') || apiKey.length < 20;

const firebaseConfig = {
  apiKey: apiKey,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'bazardoot.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'bazardoot',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'bazardoot.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '561342453202',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:561342453202:web:f7030001b32b247283a40b',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-17HC28NVZ0',
};

let auth = null;
let googleProvider = null;

if (!getApps().length) {
  try {
    const app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    googleProvider = new GoogleAuthProvider();
    googleProvider.setCustomParameters({ prompt: 'select_account' });
  } catch (err) {
    console.warn('[Firebase Init Warning]:', err.message);
  }
} else {
  const app = getApps()[0];
  auth = getAuth(app);
  googleProvider = new GoogleAuthProvider();
}

export function isFirebaseConfigured() {
  return !isPlaceholderKey;
}

export async function signInWithGooglePopup() {
  if (isPlaceholderKey) {
    const error = new Error('FIREBASE_API_KEY_REQUIRED');
    error.code = 'auth/api-key-missing';
    throw error;
  }

  if (!auth) {
    throw new Error('Firebase Auth is not initialized. Please verify your configuration.');
  }

  try {
    const result = await signInWithPopup(auth, googleProvider);
    const idToken = await result.user.getIdToken();
    return { idToken, user: result.user };
  } catch (error) {
    console.error('Firebase Google Sign-In Error:', error);
    throw error;
  }
}

export { auth, googleProvider };
