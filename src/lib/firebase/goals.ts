import { firestore } from '../firebase';
import { Goal, GoalTemplate } from '../../types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const goalsCollection = (uid: string) =>
  firestore().collection('users').doc(uid).collection('goals');

// ---------------------------------------------------------------------------
// Write operations
// ---------------------------------------------------------------------------

export interface CreateGoalInput {
  name: string;
  targetAmount: number;
  monthlyAllocation: number;
  templateType: GoalTemplate;
  deadline?: Date;
}

/**
 * Create a new goal document in the user's goals subcollection.
 * Uses set with a generated doc ID so the ID is available immediately.
 */
export const createGoal = async (
  uid: string,
  data: CreateGoalInput,
): Promise<string> => {
  const ref = goalsCollection(uid).doc();

  await ref.set({
    name: data.name,
    targetAmount: data.targetAmount,
    monthlyAllocation: data.monthlyAllocation,
    templateType: data.templateType,
    createdAt: firestore.FieldValue.serverTimestamp(),
    ...(data.deadline
      ? { deadline: firestore.Timestamp.fromDate(data.deadline) }
      : {}),
  });

  return ref.id;
};

/**
 * Partially update an existing goal.
 */
export const updateGoal = async (
  uid: string,
  goalId: string,
  data: Partial<Omit<Goal, 'id' | 'createdAt'>>,
): Promise<void> => {
  await goalsCollection(uid).doc(goalId).update(data);
};

/**
 * Delete a goal document.
 */
export const deleteGoal = async (
  uid: string,
  goalId: string,
): Promise<void> => {
  await goalsCollection(uid).doc(goalId).delete();
};

/**
 * Mark a goal as completed by setting completedAt.
 */
export const markGoalCompleted = async (
  uid: string,
  goalId: string,
): Promise<void> => {
  await goalsCollection(uid).doc(goalId).update({
    completedAt: firestore.FieldValue.serverTimestamp(),
  });
};

// ---------------------------------------------------------------------------
// Read operations
// ---------------------------------------------------------------------------

/**
 * Real-time listener for all active (non-completed) goals.
 *
 * Fetches all goals ordered by createdAt and filters out completed ones
 * client-side. This avoids needing a composite Firestore index
 * (completedAt + createdAt) which is overkill for a personal app with
 * a small number of goals per user.
 *
 * Returns the unsubscribe function.
 */
export const subscribeGoals = (
  uid: string,
  callback: (goals: Goal[]) => void,
): (() => void) => {
  return goalsCollection(uid)
    .orderBy('createdAt', 'asc')
    .onSnapshot(
      (snapshot) => {
        const goals: Goal[] = (
          snapshot.docs.map((doc) => ({
            id: doc.id,
            ...doc.data(),
          })) as Goal[]
        ).filter((g) => !g.completedAt);
        callback(goals);
      },
      (error) => {
        console.error('Goals snapshot error:', error);
        callback([]);
      },
    );
};

/**
 * Real-time listener for ALL goals (including completed).
 * Returns the unsubscribe function.
 */
export const subscribeAllGoals = (
  uid: string,
  callback: (goals: Goal[]) => void,
): (() => void) => {
  return goalsCollection(uid)
    .orderBy('createdAt', 'asc')
    .onSnapshot(
      (snapshot) => {
        const goals: Goal[] = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as Goal[];
        callback(goals);
      },
      (error) => {
        console.error('All goals snapshot error:', error);
        callback([]);
      },
    );
};
