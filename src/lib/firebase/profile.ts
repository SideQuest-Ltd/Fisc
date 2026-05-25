import { firestore } from '../firebase';
import { ProfileData, ExtraEntry, FixedExpenses } from '../../types';

/**
 * Save (or overwrite) the user's quiz profile data.
 * Uses set with merge to safely upsert — avoids the "doc not found" issue
 * documented in progress.md.
 */
export const saveProfile = async (
  uid: string,
  data: Omit<ProfileData, 'onboarded' | 'quizUpdatedAt'>
): Promise<void> => {
  await firestore().collection('users').doc(uid).set(
    {
      monthlyIncome: data.monthlyIncome,
      currentSavings: data.currentSavings,
      monthlySavingsGoal: data.monthlySavingsGoal,
      totalSavingsGoal: data.totalSavingsGoal,
      fixedExpenses: data.fixedExpenses,
      generalExpenses: data.generalExpenses,
      onboarded: true,
      quizUpdatedAt: firestore.FieldValue.serverTimestamp(),
    },
    { merge: true }
  );
};

/**
 * Reset user profile onboarded status to false.
 */
export const resetOnboarding = async (uid: string): Promise<void> => {
  await firestore().collection('users').doc(uid).set(
    {
      onboarded: false,
    },
    { merge: true }
  );
};

/**
 * One-shot fetch of the user's profile document.
 */
export const getProfile = async (uid: string): Promise<ProfileData | null> => {
  const doc = await firestore().collection('users').doc(uid).get();
  const data = doc.data();
  if (!data) return null;
  return data as ProfileData;
};

/**
 * Real-time listener on the user's profile document.
 * Returns the unsubscribe function.
 */
export const subscribeProfile = (
  uid: string,
  callback: (profile: ProfileData | null) => void
): (() => void) => {
  return firestore()
    .collection('users')
    .doc(uid)
    .onSnapshot(
      (doc) => {
        if (doc.data()) {
          callback(doc.data() as ProfileData);
        } else {
          callback(null);
        }
      },
      (error) => {
        console.error('Profile snapshot error:', error);
        callback(null);
      }
    );
};

/**
 * Add an extra saving entry and increment currentSavings atomically.
 */
export const addExtraSaving = async (
  uid: string,
  amount: number,
  label?: string
): Promise<void> => {
  const batch = firestore().batch();

  // Add to subcollection
  const entryRef = firestore()
    .collection('users')
    .doc(uid)
    .collection('extraSavings')
    .doc();

  batch.set(entryRef, {
    amount,
    label: label || '',
    date: firestore.FieldValue.serverTimestamp(),
  });

  // Increment currentSavings on the profile
  const profileRef = firestore().collection('users').doc(uid);
  batch.update(profileRef, {
    currentSavings: firestore.FieldValue.increment(amount),
  });

  await batch.commit();
};

/**
 * Log an extra spend entry and decrement currentSavings atomically.
 */
export const addExtraSpend = async (
  uid: string,
  amount: number,
  label?: string
): Promise<void> => {
  const batch = firestore().batch();

  // Add to subcollection
  const entryRef = firestore()
    .collection('users')
    .doc(uid)
    .collection('extraSpending')
    .doc();

  batch.set(entryRef, {
    amount,
    label: label || '',
    date: firestore.FieldValue.serverTimestamp(),
  });

  // Decrement currentSavings on the profile
  const profileRef = firestore().collection('users').doc(uid);
  batch.update(profileRef, {
    currentSavings: firestore.FieldValue.increment(-amount),
  });

  await batch.commit();
};

/**
 * Real-time listener for recent extra savings entries.
 */
export const subscribeExtraSavings = (
  uid: string,
  limit: number,
  callback: (entries: ExtraEntry[]) => void
): (() => void) => {
  return firestore()
    .collection('users')
    .doc(uid)
    .collection('extraSavings')
    .orderBy('date', 'desc')
    .limit(limit)
    .onSnapshot(
      (snapshot) => {
        const entries: ExtraEntry[] = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as ExtraEntry[];
        callback(entries);
      },
      (error) => {
        console.error('Extra savings snapshot error:', error);
        callback([]);
      }
    );
};

/**
 * Real-time listener for recent extra spending entries.
 */
export const subscribeExtraSpending = (
  uid: string,
  limit: number,
  callback: (entries: ExtraEntry[]) => void
): (() => void) => {
  return firestore()
    .collection('users')
    .doc(uid)
    .collection('extraSpending')
    .orderBy('date', 'desc')
    .limit(limit)
    .onSnapshot(
      (snapshot) => {
        const entries: ExtraEntry[] = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as ExtraEntry[];
        callback(entries);
      },
      (error) => {
        console.error('Extra spending snapshot error:', error);
        callback([]);
      }
    );
};

export const sumFixedExpenses = (fixed?: FixedExpenses): number => {
  if (!fixed) return 0;
  return (fixed.rent || 0) + (fixed.car || 0) + (fixed.subscriptions || 0) + (fixed.other || 0);
};
