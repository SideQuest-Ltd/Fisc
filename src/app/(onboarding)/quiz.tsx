import React, { useState, useEffect } from 'react';
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Colors } from '../../constants/colors';
import { auth } from '../../lib/firebase';
import { saveProfile } from '../../lib/firebase/profile';
import useAuth from '../../hooks/useAuth';

const TOTAL_STEPS = 5;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Parse a numeric string, returning 0 for empty / invalid. */
const toNum = (v: string): number => {
  const n = parseFloat(v);
  return Number.isNaN(n) ? 0 : n;
};

/** Returns true when every value in the array is a valid, non-negative number string. */
const allValid = (values: string[]): boolean =>
  values.every((v) => {
    const trimmed = v.trim();
    if (trimmed === '') return false;
    const n = parseFloat(trimmed);
    return !Number.isNaN(n) && n >= 0;
  });

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function QuizScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    monthlyIncome?: string;
    currentSavings?: string;
    monthlySavingsGoal?: string;
    totalSavingsGoal?: string;
    fixedRent?: string;
    fixedCar?: string;
    fixedSubscriptions?: string;
    fixedOther?: string;
    generalExpenses?: string;
  }>();

  // Step index (0‒4)
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Animated progress width
  const [progressAnim] = useState(() => new Animated.Value(1 / TOTAL_STEPS));

  const { profile, loading: authLoading } = useAuth();
  const [profileLoaded, setProfileLoaded] = useState(false);

  // --- Form state ---
  const [monthlyIncome, setMonthlyIncome] = useState(params.monthlyIncome ?? '');
  const [currentSavings, setCurrentSavings] = useState(params.currentSavings ?? '');
  const [monthlySavingsGoal, setMonthlySavingsGoal] = useState(params.monthlySavingsGoal ?? '');
  const [totalSavingsGoal, setTotalSavingsGoal] = useState(params.totalSavingsGoal ?? '');
  const [fixedRent, setFixedRent] = useState(params.fixedRent ?? '');
  const [fixedCar, setFixedCar] = useState(params.fixedCar ?? '');
  const [fixedSubscriptions, setFixedSubscriptions] = useState(params.fixedSubscriptions ?? '');
  const [fixedOther, setFixedOther] = useState(params.fixedOther ?? '');
  const [generalExpenses, setGeneralExpenses] = useState(params.generalExpenses ?? '');

  useEffect(() => {
    if (!authLoading && profile && !profileLoaded) {
      if (profile.monthlyIncome !== undefined) setMonthlyIncome(String(profile.monthlyIncome));
      if (profile.currentSavings !== undefined) setCurrentSavings(String(profile.currentSavings));
      if (profile.monthlySavingsGoal !== undefined) setMonthlySavingsGoal(String(profile.monthlySavingsGoal));
      if (profile.totalSavingsGoal !== undefined) setTotalSavingsGoal(String(profile.totalSavingsGoal));
      
      const fixed = profile.fixedExpenses;
      if (fixed) {
        if (fixed.rent !== undefined) setFixedRent(String(fixed.rent));
        if (fixed.car !== undefined) setFixedCar(String(fixed.car));
        if (fixed.subscriptions !== undefined) setFixedSubscriptions(String(fixed.subscriptions));
        if (fixed.other !== undefined) setFixedOther(String(fixed.other));
      }
      
      if (profile.generalExpenses !== undefined) setGeneralExpenses(String(profile.generalExpenses));
      setProfileLoaded(true);
    }
  }, [profile, authLoading, profileLoaded]);

  // Animate progress bar when step changes
  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: (step + 1) / TOTAL_STEPS,
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [step]);

  if (authLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={Colors.secondary} />
      </View>
    );
  }

  // Fixed expenses running total
  const fixedTotal =
    toNum(fixedRent) + toNum(fixedCar) + toNum(fixedSubscriptions) + toNum(fixedOther);

  // --- Validation per step ---
  const isStepValid = (): boolean => {
    switch (step) {
      case 0:
        return allValid([monthlyIncome]);
      case 1:
        return allValid([currentSavings, monthlySavingsGoal, totalSavingsGoal]);
      case 2:
        return allValid([fixedRent, fixedCar, fixedSubscriptions, fixedOther]);
      case 3:
        return allValid([generalExpenses]);
      case 4:
        return true; // review step
      default:
        return false;
    }
  };

  // --- Navigation ---
  const goNext = () => {
    if (step < TOTAL_STEPS - 1) setStep(step + 1);
  };

  const goBack = () => {
    if (step > 0) setStep(step - 1);
  };

  // --- Submit ---
  const handleConfirm = async () => {
    const user = auth().currentUser;
    if (!user) return;

    setSaving(true);
    setError(null);

    try {
      await saveProfile(user.uid, {
        monthlyIncome: toNum(monthlyIncome),
        currentSavings: toNum(currentSavings),
        monthlySavingsGoal: toNum(monthlySavingsGoal),
        totalSavingsGoal: toNum(totalSavingsGoal),
        fixedExpenses: {
          rent: toNum(fixedRent),
          car: toNum(fixedCar),
          subscriptions: toNum(fixedSubscriptions),
          other: toNum(fixedOther),
        },
        generalExpenses: toNum(generalExpenses),
      });

      router.replace('/(tabs)/dashboard');
    } catch (e) {
      console.error('Error saving profile:', e);
      setError('Something went wrong. Please try again.');
      setSaving(false);
    }
  };

  // --- Shared input renderer ---
  const renderInput = (
    label: string,
    value: string,
    onChange: (v: string) => void,
    placeholder: string = '0',
  ) => (
    <View style={styles.inputGroup}>
      <Text style={styles.inputLabel}>{label}</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChange}
        keyboardType="decimal-pad"
        placeholder={placeholder}
        placeholderTextColor={Colors.outline}
        returnKeyType="done"
      />
    </View>
  );

  // --- Step renderers ---
  const renderStep = () => {
    switch (step) {
      case 0:
        return (
          <View style={styles.stepContent}>
            <Text style={styles.stepTitle}>Your income</Text>
            <Text style={styles.stepSubtitle}>
              How much do you earn each month?
            </Text>
            {renderInput('Monthly income ($)', monthlyIncome, setMonthlyIncome)}
          </View>
        );

      case 1:
        return (
          <View style={styles.stepContent}>
            <Text style={styles.stepTitle}>Savings</Text>
            <Text style={styles.stepSubtitle}>
              Where are you now, and where do you want to be?
            </Text>
            {renderInput('Current savings balance ($)', currentSavings, setCurrentSavings)}
            {renderInput('Monthly savings goal ($)', monthlySavingsGoal, setMonthlySavingsGoal)}
            {renderInput('Total savings goal ($)', totalSavingsGoal, setTotalSavingsGoal)}
          </View>
        );

      case 2:
        return (
          <View style={styles.stepContent}>
            <Text style={styles.stepTitle}>Fixed expenses</Text>
            <Text style={styles.stepSubtitle}>Monthly fixed expenses</Text>
            {renderInput('Rent / Mortgage ($)', fixedRent, setFixedRent)}
            {renderInput('Car payment ($)', fixedCar, setFixedCar)}
            {renderInput('Subscriptions ($)', fixedSubscriptions, setFixedSubscriptions)}
            {renderInput('Other fixed ($)', fixedOther, setFixedOther)}

            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Total fixed</Text>
              <Text style={styles.totalValue}>
                ${fixedTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </Text>
            </View>
          </View>
        );

      case 3:
        return (
          <View style={styles.stepContent}>
            <Text style={styles.stepTitle}>General spending</Text>
            <Text style={styles.stepSubtitle}>
              Estimated monthly general spending (groceries, dining, entertainment, etc.)
            </Text>
            {renderInput('General spending ($)', generalExpenses, setGeneralExpenses)}
          </View>
        );

      case 4:
        return (
          <View style={styles.stepContent}>
            <Text style={styles.stepTitle}>Review</Text>
            <Text style={styles.stepSubtitle}>
              Make sure everything looks right.
            </Text>

            <View style={styles.reviewCard}>
              <ReviewRow label="Monthly income" value={toNum(monthlyIncome)} />
              <ReviewDivider />
              <ReviewRow label="Current savings" value={toNum(currentSavings)} />
              <ReviewRow label="Monthly savings goal" value={toNum(monthlySavingsGoal)} />
              <ReviewRow label="Total savings goal" value={toNum(totalSavingsGoal)} />
              <ReviewDivider />
              <ReviewRow label="Rent / Mortgage" value={toNum(fixedRent)} />
              <ReviewRow label="Car payment" value={toNum(fixedCar)} />
              <ReviewRow label="Subscriptions" value={toNum(fixedSubscriptions)} />
              <ReviewRow label="Other fixed" value={toNum(fixedOther)} />
              <ReviewRow label="Total fixed" value={fixedTotal} bold />
              <ReviewDivider />
              <ReviewRow label="General spending" value={toNum(generalExpenses)} />
            </View>
          </View>
        );

      default:
        return null;
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.container}>
        {/* Progress bar */}
        <View style={styles.progressContainer}>
          <View style={styles.progressTrack}>
            <Animated.View
              style={[
                styles.progressFill,
                {
                  width: progressAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0%', '100%'],
                  }),
                },
              ]}
            />
          </View>
          <Text style={styles.progressText}>
            {step + 1} / {TOTAL_STEPS}
          </Text>
        </View>

        {/* Scrollable content */}
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {renderStep()}
        </ScrollView>

        {/* Error message */}
        {error && <Text style={styles.errorText}>{error}</Text>}

        {/* Navigation buttons */}
        <View style={styles.navRow}>
          {step > 0 ? (
            <TouchableOpacity style={styles.backButton} onPress={goBack}>
              <Text style={styles.backButtonText}>Back</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.navSpacer} />
          )}

          {step < TOTAL_STEPS - 1 ? (
            <TouchableOpacity
              style={[styles.nextButton, !isStepValid() && styles.buttonDisabled]}
              onPress={goNext}
              disabled={!isStepValid()}
            >
              <Text style={styles.nextButtonText}>Next</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.confirmButton, saving && styles.buttonDisabled]}
              onPress={handleConfirm}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color={Colors.onSecondary} />
              ) : (
                <Text style={styles.confirmButtonText}>Looks good</Text>
              )}
            </TouchableOpacity>
          )}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

// ---------------------------------------------------------------------------
// Sub‑components
// ---------------------------------------------------------------------------

function ReviewRow({ label, value, bold }: { label: string; value: number; bold?: boolean }) {
  return (
    <View style={styles.reviewRow}>
      <Text style={[styles.reviewLabel, bold && styles.reviewBold]}>{label}</Text>
      <Text style={[styles.reviewValue, bold && styles.reviewBold]}>
        ${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
      </Text>
    </View>
  );
}

function ReviewDivider() {
  return <View style={styles.reviewDivider} />;
}

// ---------------------------------------------------------------------------
// Styles – strictly following DESIGN.md
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    paddingTop: 60,
    paddingHorizontal: 16,
    paddingBottom: 32,
  },

  // Progress
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
    gap: 12,
  },
  progressTrack: {
    flex: 1,
    height: 6,
    backgroundColor: Colors.surfaceContainerHigh,
    borderRadius: 9999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.secondary,
    borderRadius: 9999,
  },
  progressText: {
    fontFamily: 'Geist',
    fontSize: 12,
    fontWeight: '500',
    letterSpacing: 0.6,
    color: Colors.muted,
  },

  // Scroll
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 24,
  },

  // Step content
  stepContent: {
    flex: 1,
  },
  stepTitle: {
    fontFamily: 'Geist',
    fontSize: 24,
    fontWeight: '600',
    lineHeight: 32,
    letterSpacing: -0.24,
    color: Colors.primary,
    marginBottom: 8,
  },
  stepSubtitle: {
    fontFamily: 'Inter',
    fontSize: 16,
    fontWeight: '400',
    lineHeight: 24,
    color: Colors.muted,
    marginBottom: 32,
  },

  // Inputs
  inputGroup: {
    marginBottom: 20,
  },
  inputLabel: {
    fontFamily: 'Geist',
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
    letterSpacing: 0.28,
    color: Colors.text,
    marginBottom: 8,
  },
  input: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontFamily: 'Inter',
    fontSize: 16,
    lineHeight: 24,
    color: Colors.text,
  },

  // Fixed expenses total
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.surfaceContainer,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginTop: 8,
  },
  totalLabel: {
    fontFamily: 'Geist',
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
  },
  totalValue: {
    fontFamily: 'Geist',
    fontSize: 18,
    fontWeight: '700',
    color: Colors.secondary,
  },

  // Review
  reviewCard: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 24,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 20,
    elevation: 2,
  },
  reviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
  reviewLabel: {
    fontFamily: 'Inter',
    fontSize: 14,
    lineHeight: 20,
    color: Colors.muted,
  },
  reviewValue: {
    fontFamily: 'Inter',
    fontSize: 14,
    lineHeight: 20,
    color: Colors.text,
  },
  reviewBold: {
    fontWeight: '600',
    color: Colors.primary,
  },
  reviewDivider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: 4,
  },

  // Navigation row
  navRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 16,
    gap: 12,
  },
  navSpacer: {
    flex: 1,
  },
  backButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: Colors.primary,
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
  },
  backButtonText: {
    fontFamily: 'Geist',
    fontSize: 16,
    fontWeight: '600',
    color: Colors.primary,
  },
  nextButton: {
    flex: 1,
    backgroundColor: Colors.primary,
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
  },
  nextButtonText: {
    fontFamily: 'Geist',
    fontSize: 16,
    fontWeight: '600',
    color: Colors.card,
  },
  confirmButton: {
    flex: 1,
    backgroundColor: Colors.secondary,
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
  },
  confirmButtonText: {
    fontFamily: 'Geist',
    fontSize: 16,
    fontWeight: '600',
    color: Colors.onSecondary,
  },
  buttonDisabled: {
    opacity: 0.5,
  },

  // Error
  errorText: {
    fontFamily: 'Inter',
    fontSize: 14,
    color: Colors.error,
    textAlign: 'center',
    marginTop: 8,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
});
