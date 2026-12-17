// Firebase app + Auth (Google sign-in).
//
// Project: mindmate-chat-9975 (created for MindMate, owned by the same
// Google account used in the Firebase console). The web config below is
// NOT secret — Firebase web apiKeys are public identifiers; access is
// controlled by (a) enabling the Google provider in Firebase Console →
// Authentication → Sign-in method, and (b) the Authorized domains list
// (localhost + the Vercel production/preview domains).
// Environment variables (VITE_FIREBASE_*) override these defaults when set
// (they are configured on Vercel for production/preview/development).

import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, type Auth } from "firebase/auth";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? "AIzaSyAGqPgGJvOsjnycQsRTakMpRFymUACBiF0",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? "mindmate-chat-9975.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? "mindmate-chat-9975",
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? "mindmate-chat-9975.firebasestorage.app",
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? "283772393571",
  appId:
    import.meta.env.VITE_FIREBASE_APP_ID ?? "1:283772393571:web:2efbae28c711d3e53f8056",
};

export const isFirebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

export const firebaseApp: FirebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const firebaseAuth: Auth = getAuth(firebaseApp);

export const createGoogleProvider = (): GoogleAuthProvider => {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return provider;
};
