import React, { useEffect, useState, useCallback } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Line, Circle, Polyline, Text as SvgText, Defs, Line as DashedLine, Path } from 'react-native-svg';
import { Colors } from '../../constants/colors';
import useAuth from '../../hooks/useAuth';
import { auth } from '../../lib/firebase';
import {
  subscribeProfile,
  subscribeExtraSavings,
  subscribeExtraSpending,
  addExtraSaving,
  addExtraSpend,
  sumFixedExpenses,
} from '../../lib/firebase/profile';
import { markGoalCompleted } from '../../lib/firebase/goals';
import { useGoals } from '../../hooks/useGoals';
import { GoalCard } from '../../components/GoalCard';
import { ProfileData, ExtraEntry } from '../../types';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const CHART_WIDTH = 340;
const CHART_HEIGHT = 200;
const CHART_PADDING = { top: 20, right: 20, bottom: 30, left: 55 };
const PLOT_W = CHART_WIDTH - CHART_PADDING.left - CHART_PADDING.right;
const PLOT_H = CHART_HEIGHT - CHART_PADDING.top - CHART_PADDING.bottom;

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function DashboardScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [extraSavings, setExtraSavings] = useState<ExtraEntry[]>([]);
  const [extraSpending, setExtraSpending] = useState<ExtraEntry[]>([]);
  const [loadingProfile, setLoadingProfile] = useState(true);

  // Goals
  const { goals, loading: goalsLoading } = useGoals(user?.uid);

  // Extra saving form
  const [savingAmount, setSavingAmount] = useState('');
  const [savingLabel, setSavingLabel] = useState('');
  const [savingBusy, setSavingBusy] = useState(false);

  // Extra spending form
  const [spendingAmount, setSpendingAmount] = useState('');
  const [spendingLabel, setSpendingLabel] = useState('');
  const [spendingBusy, setSpendingBusy] = useState(false);

  // ---------------------------------------------------------------------------
  // Firestore listeners
  // ---------------------------------------------------------------------------

  useEffect(() => {
    if (!user) return;

    const unsubProfile = subscribeProfile(user.uid, (p) => {
      setProfile(p);
      setLoadingProfile(false);
    });

    const unsubSavings = subscribeExtraSavings(user.uid, 5, setExtraSavings);
    const unsubSpending = subscribeExtraSpending(user.uid, 5, setExtraSpending);

    return () => {
      unsubProfile();
      unsubSavings();
      unsubSpending();
    };
  }, [user?.uid]);

  // ---------------------------------------------------------------------------
  // Derived values
  // ---------------------------------------------------------------------------

  const fixedTotal = profile ? sumFixedExpenses(profile.fixedExpenses) : 0;

  const monthlySurplus = profile
    ? (profile.monthlyIncome ?? 0) -
      (profile.monthlySavingsGoal ?? 0) -
      fixedTotal -
      (profile.generalExpenses ?? 0)
    : 0;

  // Projection: linear growth from currentSavings at monthlySavingsGoal per month
  const projectionPoints: { month: number; value: number }[] = [];
  if (profile) {
    const curSavings = profile.currentSavings ?? 0;
    const savGoal = profile.monthlySavingsGoal ?? 0;
    for (let m = 0; m <= 12; m++) {
      projectionPoints.push({
        month: m,
        value: curSavings + savGoal * m,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Handlers
  // ---------------------------------------------------------------------------

  const handleAddSaving = useCallback(async () => {
    if (!user || !savingAmount.trim()) return;
    const amount = parseFloat(savingAmount);
    if (Number.isNaN(amount) || amount <= 0) return;

    setSavingBusy(true);
    try {
      await addExtraSaving(user.uid, amount, savingLabel.trim() || undefined);
      setSavingAmount('');
      setSavingLabel('');
    } catch (e) {
      console.error('Error adding saving:', e);
    }
    setSavingBusy(false);
  }, [user, savingAmount, savingLabel]);

  const handleAddSpend = useCallback(async () => {
    if (!user || !spendingAmount.trim()) return;
    const amount = parseFloat(spendingAmount);
    if (Number.isNaN(amount) || amount <= 0) return;

    setSpendingBusy(true);
    try {
      await addExtraSpend(user.uid, amount, spendingLabel.trim() || undefined);
      setSpendingAmount('');
      setSpendingLabel('');
    } catch (e) {
      console.error('Error adding spend:', e);
    }
    setSpendingBusy(false);
  }, [user, spendingAmount, spendingLabel]);

  const handleMarkComplete = useCallback(
    async (goal: { id: string }) => {
      if (!user) return;
      try {
        await markGoalCompleted(user.uid, goal.id);
      } catch (e) {
        console.error('Error marking goal complete:', e);
      }
    },
    [user],
  );



  // ---------------------------------------------------------------------------
  // Loading state
  // ---------------------------------------------------------------------------

  if (loadingProfile) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={Colors.secondary} />
      </View>
    );
  }

  if (!profile) {
    return (
      <View style={styles.centered}>
        <Text style={styles.emptyText}>No profile data found.</Text>
      </View>
    );
  }

  // ---------------------------------------------------------------------------
  // Chart helpers
  // ---------------------------------------------------------------------------

  const allValues = projectionPoints.map((p) => p.value);
  allValues.push(profile.totalSavingsGoal ?? 0);
  const yMin = 0;
  const yMax = Math.max(...allValues) * 1.15 || 100; // Fallback to 100 if all values are 0

  const xScale = (month: number) =>
    CHART_PADDING.left + (month / 12) * PLOT_W;
  const yScale = (value: number) =>
    CHART_PADDING.top + PLOT_H - ((value - yMin) / (yMax - yMin)) * PLOT_H;

  const polylinePoints = projectionPoints
    .map((p) => `${xScale(p.month)},${yScale(p.value)}`)
    .join(' ');

  // Find where projection crosses the goal
  const goalY = profile.totalSavingsGoal ?? 0;
  let crossMonth: number | null = null;
  for (let i = 0; i < projectionPoints.length - 1; i++) {
    const cur = projectionPoints[i];
    const next = projectionPoints[i + 1];
    if (cur.value <= goalY && next.value >= goalY) {
      // Linear interpolation
      const frac =
        next.value === cur.value
          ? 0
          : (goalY - cur.value) / (next.value - cur.value);
      crossMonth = cur.month + frac;
      break;
    }
  }
  // Check if already at or above goal
  if (projectionPoints.length > 0 && projectionPoints[0].value >= goalY) {
    crossMonth = 0;
  }

  // Y‑axis tick values
  const yTicks = 5;
  const yTickValues: number[] = [];
  for (let i = 0; i <= yTicks; i++) {
    yTickValues.push(yMin + ((yMax - yMin) / yTicks) * i);
  }

  // Format currency abbreviated
  const fmtShort = (n: number): string => {
    if (n >= 1000) return `$${(n / 1000).toFixed(0)}k`;
    return `$${n.toFixed(0)}`;
  };

  const fmtCurrency = (n: number | undefined | null): string => {
    const val = n ?? 0;
    return `$${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Dashboard</Text>
        <TouchableOpacity onPress={() => router.push('/settings')} style={styles.settingsButton}>
          <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={Colors.primary} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <Circle cx="12" cy="12" r="3" />
            <Path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </Svg>
        </TouchableOpacity>
      </View>

      {/* 1. Savings Projection Chart */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Savings Projection</Text>
        <Text style={styles.sectionSubtitle}>12-month outlook</Text>

        <View style={styles.chartContainer}>
          <Svg width={CHART_WIDTH} height={CHART_HEIGHT}>
            {/* Y axis labels */}
            {yTickValues.map((val, i) => (
              <SvgText
                key={`ytick-${i}`}
                x={CHART_PADDING.left - 8}
                y={yScale(val) + 4}
                textAnchor="end"
                fontSize={10}
                fontWeight="500"
                fill={Colors.muted}
              >
                {fmtShort(val)}
              </SvgText>
            ))}

            {/* X axis labels */}
            {[0, 3, 6, 9, 12].map((m) => (
              <SvgText
                key={`xtick-${m}`}
                x={xScale(m)}
                y={CHART_HEIGHT - 6}
                textAnchor="middle"
                fontSize={10}
                fontWeight="500"
                fill={Colors.muted}
              >
                {m === 0 ? 'Now' : `${m}m`}
              </SvgText>
            ))}

            {/* Grid lines */}
            {yTickValues.map((val, i) => (
              <Line
                key={`grid-${i}`}
                x1={CHART_PADDING.left}
                y1={yScale(val)}
                x2={CHART_WIDTH - CHART_PADDING.right}
                y2={yScale(val)}
                stroke={Colors.border}
                strokeWidth={1}
              />
            ))}

            {/* Goal dashed line */}
            <Line
              x1={CHART_PADDING.left}
              y1={yScale(goalY)}
              x2={CHART_WIDTH - CHART_PADDING.right}
              y2={yScale(goalY)}
              stroke={Colors.primary}
              strokeWidth={2}
              strokeDasharray="6,4"
            />

            {/* Goal label */}
            <SvgText
              x={CHART_WIDTH - CHART_PADDING.right}
              y={yScale(goalY) - 6}
              textAnchor="end"
              fontSize={10}
              fontWeight="600"
              fill={Colors.primary}
            >
              Goal
            </SvgText>

            {/* Projection line */}
            <Polyline
              points={polylinePoints}
              fill="none"
              stroke={Colors.income}
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Start dot */}
            <Circle
              cx={xScale(0)}
              cy={yScale(projectionPoints[0]?.value ?? 0)}
              r={4}
              fill={Colors.income}
            />

            {/* Cross-goal marker */}
            {crossMonth !== null && crossMonth <= 12 && (
              <Circle
                cx={xScale(crossMonth)}
                cy={yScale(goalY)}
                r={6}
                fill={Colors.secondary}
                stroke={Colors.card}
                strokeWidth={2}
              />
            )}
          </Svg>
        </View>
      </View>

      {/* 2. Your Goals Section */}
      <View style={styles.goalsSection}>
        <View style={styles.goalsSectionHeader}>
          <Text style={styles.sectionTitle}>Your Goals</Text>
          <TouchableOpacity
            style={styles.addGoalButton}
            onPress={() => router.push('/add-goal')}
          >
            <Text style={styles.addGoalButtonText}>+ Add Goal</Text>
          </TouchableOpacity>
        </View>

        {goalsLoading ? (
          <View style={styles.goalsLoading}>
            <ActivityIndicator size="small" color={Colors.secondary} />
          </View>
        ) : goals.length === 0 ? (
          <TouchableOpacity
            style={styles.emptyGoalsCard}
            activeOpacity={0.7}
            onPress={() => router.push('/add-goal')}
          >
            <Text style={styles.emptyGoalsIcon}>🎯</Text>
            <Text style={styles.emptyGoalsTitle}>No goals yet</Text>
            <Text style={styles.emptyGoalsSubtitle}>
              Tap to create your first savings goal
            </Text>
          </TouchableOpacity>
        ) : (
          goals.map((goal) => (
            <GoalCard
              key={goal.id}
              goal={goal}
              onComplete={handleMarkComplete}
            />
          ))
        )}
      </View>

      {/* 3. Current Savings Card */}
      <View style={styles.card}>
        <Text style={styles.savingsAmount}>{fmtCurrency(profile.currentSavings ?? 0)}</Text>
        <Text style={styles.savingsLabel}>Current Savings</Text>
        <View style={styles.surplusRow}>
          <Text style={styles.surplusLabel}>Monthly surplus</Text>
          <Text
            style={[
              styles.surplusValue,
              { color: monthlySurplus >= 0 ? Colors.income : Colors.expense },
            ]}
          >
            {fmtCurrency(monthlySurplus)}
          </Text>
        </View>
      </View>

      {/* 3. Extra Savings */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Add a saving</Text>
        <View style={styles.entryForm}>
          <TextInput
            style={[styles.entryInput, { flex: 1 }]}
            placeholder="Amount"
            placeholderTextColor={Colors.outline}
            value={savingAmount}
            onChangeText={setSavingAmount}
            keyboardType="decimal-pad"
            returnKeyType="done"
          />
          <TextInput
            style={[styles.entryInput, { flex: 1.5 }]}
            placeholder="Label (optional)"
            placeholderTextColor={Colors.outline}
            value={savingLabel}
            onChangeText={setSavingLabel}
            returnKeyType="done"
          />
          <TouchableOpacity
            style={[styles.entryButton, savingBusy && styles.buttonDisabled]}
            onPress={handleAddSaving}
            disabled={savingBusy}
          >
            {savingBusy ? (
              <ActivityIndicator color={Colors.onSecondary} size="small" />
            ) : (
              <Text style={styles.entryButtonText}>Add</Text>
            )}
          </TouchableOpacity>
        </View>

        {extraSavings.length > 0 && (
          <View style={styles.entryList}>
            {extraSavings.map((entry) => (
              <View key={entry.id} style={styles.entryRow}>
                <Text style={styles.entryLabel}>
                  {entry.label || 'Saving'}
                </Text>
                <Text style={[styles.entryAmount, { color: Colors.income }]}>
                  +{fmtCurrency(entry.amount)}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* 4. Extra Spending */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Log a spend</Text>
        <View style={styles.entryForm}>
          <TextInput
            style={[styles.entryInput, { flex: 1 }]}
            placeholder="Amount"
            placeholderTextColor={Colors.outline}
            value={spendingAmount}
            onChangeText={setSpendingAmount}
            keyboardType="decimal-pad"
            returnKeyType="done"
          />
          <TextInput
            style={[styles.entryInput, { flex: 1.5 }]}
            placeholder="Label (optional)"
            placeholderTextColor={Colors.outline}
            value={spendingLabel}
            onChangeText={setSpendingLabel}
            returnKeyType="done"
          />
          <TouchableOpacity
            style={[styles.spendButton, spendingBusy && styles.buttonDisabled]}
            onPress={handleAddSpend}
            disabled={spendingBusy}
          >
            {spendingBusy ? (
              <ActivityIndicator color={Colors.card} size="small" />
            ) : (
              <Text style={styles.spendButtonText}>Log</Text>
            )}
          </TouchableOpacity>
        </View>

        {extraSpending.length > 0 && (
          <View style={styles.entryList}>
            {extraSpending.map((entry) => (
              <View key={entry.id} style={styles.entryRow}>
                <Text style={styles.entryLabel}>
                  {entry.label || 'Spending'}
                </Text>
                <Text style={[styles.entryAmount, { color: Colors.expense }]}>
                  -{fmtCurrency(entry.amount)}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>


    </ScrollView>
  );
}

// ---------------------------------------------------------------------------
// Styles – following DESIGN.md
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    paddingTop: 60,
    paddingHorizontal: 16,
    paddingBottom: 48,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  emptyText: {
    fontFamily: 'Inter',
    fontSize: 16,
    color: Colors.muted,
  },

  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  headerTitle: {
    fontFamily: 'Geist',
    fontSize: 24,
    fontWeight: '600',
    lineHeight: 32,
    letterSpacing: -0.24,
    color: Colors.primary,
  },
  settingsButton: {
    padding: 8,
    marginRight: -8,
  },

  // Card
  card: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 24,
    marginBottom: 16,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 20,
    elevation: 2,
  },

  // Section
  sectionTitle: {
    fontFamily: 'Geist',
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontFamily: 'Inter',
    fontSize: 14,
    color: Colors.muted,
    marginBottom: 16,
  },

  // Chart
  chartContainer: {
    alignItems: 'center',
  },

  // Current savings
  savingsAmount: {
    fontFamily: 'Geist',
    fontSize: 32,
    fontWeight: '700',
    color: Colors.income,
    marginBottom: 4,
  },
  savingsLabel: {
    fontFamily: 'Inter',
    fontSize: 14,
    color: Colors.muted,
    marginBottom: 16,
  },
  surplusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.surfaceContainer,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  surplusLabel: {
    fontFamily: 'Inter',
    fontSize: 14,
    color: Colors.muted,
  },
  surplusValue: {
    fontFamily: 'Geist',
    fontSize: 16,
    fontWeight: '600',
  },

  // Entry form (savings / spending)
  entryForm: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  entryInput: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: 'Inter',
    fontSize: 14,
    color: Colors.text,
  },
  entryButton: {
    backgroundColor: Colors.secondary,
    borderRadius: 8,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  entryButtonText: {
    fontFamily: 'Geist',
    fontSize: 14,
    fontWeight: '600',
    color: Colors.onSecondary,
  },
  spendButton: {
    backgroundColor: Colors.primary,
    borderRadius: 8,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  spendButtonText: {
    fontFamily: 'Geist',
    fontSize: 14,
    fontWeight: '600',
    color: Colors.card,
  },
  buttonDisabled: {
    opacity: 0.5,
  },

  // Entry list
  entryList: {
    marginTop: 16,
  },
  entryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  entryLabel: {
    fontFamily: 'Inter',
    fontSize: 14,
    color: Colors.text,
  },
  entryAmount: {
    fontFamily: 'Geist',
    fontSize: 14,
    fontWeight: '600' as const,
  },

  // Goals section
  goalsSection: {
    marginBottom: 16,
  },
  goalsSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  addGoalButton: {
    backgroundColor: Colors.secondary,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  addGoalButtonText: {
    fontFamily: 'Geist',
    fontSize: 13,
    fontWeight: '600',
    color: Colors.onSecondary,
  },
  goalsLoading: {
    paddingVertical: 24,
    alignItems: 'center',
  },
  emptyGoalsCard: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderStyle: 'dashed',
  },
  emptyGoalsIcon: {
    fontSize: 32,
    marginBottom: 10,
  },
  emptyGoalsTitle: {
    fontFamily: 'Geist',
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: 4,
  },
  emptyGoalsSubtitle: {
    fontFamily: 'Inter',
    fontSize: 14,
    color: Colors.muted,
  },
});
