import { useState, useEffect, useMemo } from 'react';
import { Goal } from '../types';
import { subscribeGoals } from '../lib/firebase/goals';

export interface GoalWithProgress extends Goal {
  /** 0–100 clamped progress percentage */
  progressPercent: number;
  /** Estimated months remaining based on monthly allocation */
  monthsRemaining: number | null;
  /** Projected completion date */
  projectedDate: Date | null;
}

/**
 * Computes derived progress data for each goal.
 *
 * `currentSavings` is the user's total savings pot. For per-goal progress
 * we use `allocation accumulated over time` rather than splitting the pot,
 * since each goal tracks its own monthly allocation. Progress is computed
 * as: how many months of allocation have been made since the goal was
 * created, capped by targetAmount.
 *
 * A simpler alternative (used here): progress = monthsElapsed × monthlyAllocation / targetAmount.
 * This keeps things deterministic without needing a separate "saved so far" counter per goal.
 */
const computeProgress = (goal: Goal): GoalWithProgress => {
  const now = new Date();
  const createdDate = goal.createdAt?.toDate?.() ?? now;
  const monthsElapsed = Math.max(
    0,
    (now.getFullYear() - createdDate.getFullYear()) * 12 +
      (now.getMonth() - createdDate.getMonth()),
  );

  const accumulated = Math.min(
    goal.monthlyAllocation * monthsElapsed,
    goal.targetAmount,
  );

  const progressPercent =
    goal.targetAmount > 0
      ? Math.min(100, (accumulated / goal.targetAmount) * 100)
      : 0;

  // Remaining to save
  const remaining = goal.targetAmount - accumulated;

  const monthsRemaining =
    goal.monthlyAllocation > 0 && remaining > 0
      ? Math.ceil(remaining / goal.monthlyAllocation)
      : remaining <= 0
        ? 0
        : null;

  let projectedDate: Date | null = null;
  if (monthsRemaining !== null && monthsRemaining > 0) {
    projectedDate = new Date(
      now.getFullYear(),
      now.getMonth() + monthsRemaining,
      1,
    );
  } else if (monthsRemaining === 0) {
    projectedDate = now;
  }

  return {
    ...goal,
    progressPercent,
    monthsRemaining,
    projectedDate,
  };
};

/**
 * Hook for subscribing to the user's active goals with derived progress data.
 */
export function useGoals(uid: string | undefined) {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!uid) {
      setGoals([]);
      setLoading(false);
      return;
    }

    const unsubscribe = subscribeGoals(uid, (g) => {
      setGoals(g);
      setLoading(false);
    });

    return unsubscribe;
  }, [uid]);

  const goalsWithProgress: GoalWithProgress[] = useMemo(
    () => goals.map(computeProgress),
    [goals],
  );

  return { goals: goalsWithProgress, loading };
}
