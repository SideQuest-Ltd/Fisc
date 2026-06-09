import React, { useRef, useEffect } from 'react';
import {
  Animated,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Colors } from '../constants/colors';
import { GoalWithProgress } from '../hooks/useGoals';

interface GoalCardProps {
  goal: GoalWithProgress;
  onPress?: (goal: GoalWithProgress) => void;
  onComplete?: (goal: GoalWithProgress) => void;
}

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const TEMPLATE_ICONS: Record<string, string> = {
  emergency: '🛡️',
  trip: '✈️',
  debt: '💳',
  custom: '🎯',
};

const fmtCurrency = (n: number): string =>
  `$${n.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;

export function GoalCard({ goal, onPress, onComplete }: GoalCardProps) {
  // Animate the progress bar fill
  const progressAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: goal.progressPercent,
      duration: 600,
      useNativeDriver: false,
    }).start();
  }, [goal.progressPercent]);

  const icon = TEMPLATE_ICONS[goal.templateType] ?? '🎯';
  const isComplete = goal.progressPercent >= 100;

  // Format projected date
  let projectionLabel = '';
  if (goal.projectedDate && goal.monthsRemaining !== null) {
    if (goal.monthsRemaining === 0) {
      projectionLabel = 'Goal reached!';
    } else {
      projectionLabel = `${MONTH_NAMES[goal.projectedDate.getMonth()]} ${goal.projectedDate.getFullYear()}`;
    }
  } else if (goal.monthlyAllocation <= 0) {
    projectionLabel = 'No allocation set';
  }

  // Format deadline
  let deadlineLabel = '';
  if (goal.deadline) {
    const d = goal.deadline.toDate?.() ?? new Date();
    deadlineLabel = `${MONTH_NAMES[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
  }

  // Accumulated amount (for display)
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

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={() => onPress?.(goal)}
      style={styles.card}
    >
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <Text style={styles.icon}>{icon}</Text>
          <Text style={styles.goalName} numberOfLines={1}>
            {goal.name}
          </Text>
        </View>
        {deadlineLabel ? (
          <View style={styles.deadlineBadge}>
            <Text style={styles.deadlineText}>📅 {deadlineLabel}</Text>
          </View>
        ) : null}
      </View>

      {/* Progress bar */}
      <View style={styles.progressTrack}>
        <Animated.View
          style={[
            styles.progressFill,
            isComplete && styles.progressComplete,
            {
              width: progressAnim.interpolate({
                inputRange: [0, 100],
                outputRange: ['0%', '100%'],
                extrapolate: 'clamp',
              }),
            },
          ]}
        />
      </View>

      {/* Stats row */}
      <View style={styles.statsRow}>
        <Text style={styles.statsAmount}>
          {fmtCurrency(accumulated)}{' '}
          <Text style={styles.statsOf}>
            / {fmtCurrency(goal.targetAmount)}
          </Text>
        </Text>
        <Text style={styles.statsPercent}>
          {Math.round(goal.progressPercent)}%
        </Text>
      </View>

      {/* Bottom row: allocation + projection */}
      <View style={styles.bottomRow}>
        <View style={styles.allocationBadge}>
          <Text style={styles.allocationText}>
            {fmtCurrency(goal.monthlyAllocation)}/mo
          </Text>
        </View>
        {projectionLabel ? (
          <Text
            style={[
              styles.projectionText,
              isComplete && { color: Colors.income },
            ]}
          >
            {isComplete ? '🎉 ' : '📈 '}
            {projectionLabel}
          </Text>
        ) : null}
      </View>

      {/* Mark Complete button */}
      {isComplete && !goal.completedAt && onComplete && (
        <TouchableOpacity
          style={styles.completeButton}
          onPress={() => onComplete(goal)}
        >
          <Text style={styles.completeButtonText}>✓ Mark Complete</Text>
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 20,
    marginBottom: 12,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 20,
    elevation: 2,
  },

  // Header
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
  },
  icon: {
    fontSize: 22,
  },
  goalName: {
    fontFamily: 'Geist',
    fontSize: 17,
    fontWeight: '600',
    color: Colors.text,
    flex: 1,
  },
  deadlineBadge: {
    backgroundColor: Colors.surfaceContainer,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginLeft: 8,
  },
  deadlineText: {
    fontFamily: 'Inter',
    fontSize: 11,
    fontWeight: '500',
    color: Colors.muted,
  },

  // Progress bar
  progressTrack: {
    height: 8,
    backgroundColor: Colors.surfaceContainerHigh,
    borderRadius: 9999,
    overflow: 'hidden',
    marginBottom: 12,
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.income,
    borderRadius: 9999,
  },
  progressComplete: {
    backgroundColor: Colors.secondary,
  },

  // Stats
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 12,
  },
  statsAmount: {
    fontFamily: 'Geist',
    fontSize: 15,
    fontWeight: '600',
    color: Colors.text,
  },
  statsOf: {
    fontWeight: '400',
    color: Colors.muted,
    fontSize: 14,
  },
  statsPercent: {
    fontFamily: 'Geist',
    fontSize: 14,
    fontWeight: '600',
    color: Colors.income,
  },

  // Bottom row
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  allocationBadge: {
    backgroundColor: Colors.surfaceContainer,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  allocationText: {
    fontFamily: 'Geist',
    fontSize: 12,
    fontWeight: '600',
    color: Colors.secondary,
  },
  projectionText: {
    fontFamily: 'Inter',
    fontSize: 12,
    fontWeight: '500',
    color: Colors.muted,
  },

  // Complete button
  completeButton: {
    marginTop: 14,
    backgroundColor: Colors.secondary,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  completeButtonText: {
    fontFamily: 'Geist',
    fontSize: 14,
    fontWeight: '600',
    color: Colors.onSecondary,
  },
});
