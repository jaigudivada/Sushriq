import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyAwDAnFRvrX-ao7GWm6c4BYSRr7Mrf7fk4',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'sushriq.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'sushriq',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'sushriq.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '371823766084',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:371823766084:web:9d65c9abdda99a8ed4ea11',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-2VSRVCWZXP',
};

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const firebaseAuth = getAuth(app);
export const firestoreDb = getFirestore(app);
