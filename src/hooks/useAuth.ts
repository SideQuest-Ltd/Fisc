import { useState, useEffect } from 'react';
import { FirebaseAuthTypes } from '@react-native-firebase/auth';
import { auth, firestore } from '../lib/firebase';
import { ProfileData } from '../types';

/**
 * Custom hook that listens to Firebase Auth state changes and provides
 * a real-time Firestore profile listener. Uses onSnapshot instead of
 * a one-shot fetch so the auth gate reacts immediately when profile
 * fields (e.g. onboarded) change.
 */
export default function useAuth() {
  const [user, setUser] = useState<FirebaseAuthTypes.User | null>(null);
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let profileUnsubscribe: (() => void) | null = null;

    const authUnsubscribe = auth().onAuthStateChanged((currentUser) => {
      setUser(currentUser);

      // Clean up any existing profile listener
      if (profileUnsubscribe) {
        profileUnsubscribe();
        profileUnsubscribe = null;
      }

      if (currentUser) {
        // Set up real-time profile listener
        profileUnsubscribe = firestore()
          .collection('users')
          .doc(currentUser.uid)
          .onSnapshot(
            (doc) => {
              if (doc.data()) {
                setProfile(doc.data() as ProfileData);
              } else {
                // Profile doc doesn't exist yet (new signup)
                setProfile(null);
              }
              setLoading(false);
            },
            (error) => {
              console.error('Profile snapshot error in useAuth:', error);
              setProfile(null);
              setLoading(false);
            }
          );
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => {
      authUnsubscribe();
      if (profileUnsubscribe) {
        profileUnsubscribe();
      }
    };
  }, []);

  return { user, profile, loading };
}
