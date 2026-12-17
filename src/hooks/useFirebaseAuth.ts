import { useCallback, useEffect, useState } from "react";
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import { createGoogleProvider, firebaseAuth } from "@/lib/firebase";

/**
 * Firebase Google sign-in state.
 *
 * Prerequisites (one-time, in Firebase Console for project mindmate-chat-9975):
 * Authentication → Get started → Sign-in method → Google → Enable → Save,
 * and add your domains under Authentication → Settings → Authorized domains.
 * Until the provider is enabled, signInWithGoogle throws
 * auth/configuration-not-found / auth/operation-not-allowed, which the UI
 * surfaces with setup guidance.
 */
export const useFirebaseAuth = () => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(firebaseAuth, (firebaseUser) => {
      setUser(firebaseUser);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const signInWithGoogle = useCallback(async () => {
    await signInWithPopup(firebaseAuth, createGoogleProvider());
  }, []);

  const signOutFirebase = useCallback(async () => {
    await signOut(firebaseAuth);
    setUser(null);
  }, []);

  return { user, loading, signInWithGoogle, signOutFirebase };
};
