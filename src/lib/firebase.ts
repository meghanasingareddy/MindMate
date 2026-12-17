// Firebase app + Auth (Google sign-in).
//
// Project: mindmate-9975 (created for MindMate). The web config below is
// NOT secret — Firebase web apiKeys are public identifiers; access is
// controlled by (a) enabling the Google provider in Firebase Console →
// Authentication → Sign-in method, and (b) the Authorized domains list
// (localhost + the Vercel production/preview domains).
// Environment variables (VITE_FIREBASE_*) override these defaults when set
// (they are configured on Vercel for production/preview/development).

import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, type Auth } from "firebase/auth";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? "AIzaSyD82HqyPmAMOCjHNz6N1EIJuFBAyYFQvzU",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? "mindmate-9975.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? "mindmate-9975",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? "mindmate-9975.firebasestorage.app",
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? "190720432907",
  appId:
    import.meta.env.VITE_FIREBASE_APP_ID ?? "1:190720432907:web:5677605f692479c738a00e",
};

export const isFirebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

export const firebaseApp: FirebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const firebaseAuth: Auth = getAuth(firebaseApp);

export const createGoogleProvider = (): GoogleAuthProvider => {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return provider;
};
