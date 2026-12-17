import { useCallback, useState } from 'react';
import {
  loadProfile,
  saveProfile,
  type ProfileSettings,
} from '@/lib/storage';

/** Profile/settings state backed by the local storage layer. */
export const useProfile = () => {
  const [profile, setProfileState] = useState<ProfileSettings>(() => loadProfile());

  const updateProfile = useCallback((patch: Partial<ProfileSettings>) => {
    setProfileState((prev) => {
      const next = { ...prev, ...patch };
      saveProfile(next);
      return next;
    });
  }, []);

  const reloadProfile = useCallback(() => {
    setProfileState(loadProfile());
  }, []);

  return { profile, updateProfile, reloadProfile };
};
