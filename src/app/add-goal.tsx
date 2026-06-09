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
import { useRouter } from 'expo-router';
import Svg, { Polyline } from 'react-native-svg';
import { Colors } from '../constants/colors';
import {
  GOAL_TEMPLATES,
  GoalTemplateConfig,
  calcEmergencyTarget,
} from '../constants/goalTemplates';
import useAuth from '../hooks/useAuth';
import { createGoal } from '../lib/firebase/goals';
import { sumFixedExpenses } from '../lib/firebase/profile';
import { GoalTemplate } from '../types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const toNum = (v: string): number => {
  const n = parseFloat(v);
  return Number.isNaN(n) ? 0 : n;
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function AddGoalScreen() {
  const router = useRouter();
  const { user, profile } = useAuth();

  // Step: 0 = template picker, 1 = form
  const [step, setStep] = useState(0);
  const [selectedTemplate, setSelectedTemplate] =
    useState<GoalTemplateConfig | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form fields
  const [name, setName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [monthlyAllocation, setMonthlyAllocation] = useState('');
  const [deadlineEnabled, setDeadlineEnabled] = useState(false);
  // Deadline as YYYY-MM-DD string for simplicity (no date picker dep)
  const [deadlineMonth, setDeadlineMonth] = useState('');
  const [deadlineYear, setDeadlineYear] = useState('');

  // Fade animation for step transitions
  const [fadeAnim] = useState(() => new Animated.Value(1));

  const animateTransition = (nextStep: number) => {
    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 150,
      useNativeDriver: true,
    }).start(() => {
      setStep(nextStep);
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }).start();
    });
  };

  // When a template is selected, pre-fill defaults
  const handleSelectTemplate = (template: GoalTemplateConfig) => {
    setSelectedTemplate(template);
    setName(template.defaultName);
    setDeadlineEnabled(template.hasDeadline);
    setError(null);

    // Auto-calculate target for emergency fund
    if (template.type === 'emergency' && profile) {
      const fixedTotal = sumFixedExpenses(profile.fixedExpenses);
      const target = calcEmergencyTarget(
        fixedTotal,
        profile.generalExpenses ?? 0,
      );
      setTargetAmount(target > 0 ? String(target) : '');
    } else {
      setTargetAmount('');
    }

    setMonthlyAllocation('');
    setDeadlineMonth('');
    setDeadlineYear('');

    animateTransition(1);
  };

  const handleBack = () => {
    if (step === 1) {
      animateTransition(0);
    } else {
      router.back();
    }
  };

  const handleCreate = async () => {
    if (!user) return;

    const goalName = name.trim();
    const target = toNum(targetAmount);
    const allocation = toNum(monthlyAllocation);

    if (!goalName) {
      setError('Please enter a goal name.');
      return;
    }
    if (target <= 0) {
      setError('Target amount must be greater than zero.');
      return;
    }
    if (allocation < 0) {
      setError('Monthly allocation cannot be negative.');
      return;
    }

    let deadline: Date | undefined;
    if (deadlineEnabled && deadlineMonth && deadlineYear) {
      const month = parseInt(deadlineMonth, 10);
      const year = parseInt(deadlineYear, 10);
      if (month >= 1 && month <= 12 && year >= new Date().getFullYear()) {
        deadline = new Date(year, month - 1, 1);
      }
    }

    setSaving(true);
    setError(null);

    try {
      await createGoal(user.uid, {
        name: goalName,
        targetAmount: target,
        monthlyAllocation: allocation,
        templateType: selectedTemplate?.type as GoalTemplate ?? 'custom',
        deadline,
      });
      router.back();
    } catch (e) {
      console.error('Error creating goal:', e);
      setError('Failed to create goal. Please try again.');
      setSaving(false);
    }
  };

  const isFormValid =
    name.trim().length > 0 && toNum(targetAmount) > 0;

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.container}>
        {/* Navigation header */}
        <View style={styles.navHeader}>
          <TouchableOpacity onPress={handleBack} style={styles.backButton}>
            <Svg
              width={20}
              height={20}
              viewBox="0 0 24 24"
              fill="none"
              stroke={Colors.primary}
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <Polyline points="15 18 9 12 15 6" />
            </Svg>
            <Text style={styles.backText}>
              {step === 0 ? 'Cancel' : 'Back'}
            </Text>
          </TouchableOpacity>
        </View>

        <Animated.View style={[styles.flex, { opacity: fadeAnim }]}>
          {step === 0 ? (
            /* ──────── Step 0: Template Selection ──────── */
            <ScrollView
              style={styles.flex}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.pageTitle}>New Goal</Text>
              <Text style={styles.pageSubtitle}>
                Choose a template to get started
              </Text>

              <View style={styles.templateGrid}>
                {GOAL_TEMPLATES.map((t) => (
                  <TouchableOpacity
                    key={t.type}
                    style={styles.templateCard}
                    activeOpacity={0.7}
                    onPress={() => handleSelectTemplate(t)}
                  >
                    <Text style={styles.templateIcon}>{t.icon}</Text>
                    <Text style={styles.templateLabel}>{t.label}</Text>
                    <Text style={styles.templateDesc}>{t.description}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
          ) : (
            /* ──────── Step 1: Goal Details Form ──────── */
            <ScrollView
              style={styles.flex}
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.pageTitle}>
                {selectedTemplate?.icon} {selectedTemplate?.label ?? 'New Goal'}
              </Text>
              <Text style={styles.pageSubtitle}>
                Set your goal details
              </Text>

              {/* Name */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Goal name</Text>
                <TextInput
                  style={styles.input}
                  value={name}
                  onChangeText={setName}
                  placeholder="e.g. Emergency Fund"
                  placeholderTextColor={Colors.outline}
                  returnKeyType="next"
                />
              </View>

              {/* Target amount */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Target amount ($)</Text>
                <TextInput
                  style={styles.input}
                  value={targetAmount}
                  onChangeText={setTargetAmount}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor={Colors.outline}
                  returnKeyType="next"
                />
                {selectedTemplate?.type === 'emergency' && profile && (
                  <Text style={styles.hintText}>
                    Suggested: 3× your monthly expenses (
                    {`$${calcEmergencyTarget(
                      sumFixedExpenses(profile.fixedExpenses),
                      profile.generalExpenses ?? 0,
                    ).toLocaleString()}`}
                    )
                  </Text>
                )}
              </View>

              {/* Monthly allocation */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>
                  Monthly allocation ($)
                </Text>
                <TextInput
                  style={styles.input}
                  value={monthlyAllocation}
                  onChangeText={setMonthlyAllocation}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor={Colors.outline}
                  returnKeyType="done"
                />
                <Text style={styles.hintText}>
                  How much you'll save toward this goal each month. Progress is tracked automatically, and contributions should be allocated on the 1st of each month.
                </Text>
              </View>

              {/* Deadline (optional) */}
              {deadlineEnabled && (
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>
                    Deadline (optional)
                  </Text>
                  <View style={styles.deadlineRow}>
                    <TextInput
                      style={[styles.input, styles.deadlineInput]}
                      value={deadlineMonth}
                      onChangeText={setDeadlineMonth}
                      keyboardType="number-pad"
                      placeholder="MM"
                      placeholderTextColor={Colors.outline}
                      maxLength={2}
                    />
                    <Text style={styles.deadlineSeparator}>/</Text>
                    <TextInput
                      style={[styles.input, styles.deadlineInput]}
                      value={deadlineYear}
                      onChangeText={setDeadlineYear}
                      keyboardType="number-pad"
                      placeholder="YYYY"
                      placeholderTextColor={Colors.outline}
                      maxLength={4}
                    />
                  </View>
                </View>
              )}

              {!deadlineEnabled && (
                <TouchableOpacity
                  style={styles.addDeadlineButton}
                  onPress={() => setDeadlineEnabled(true)}
                >
                  <Text style={styles.addDeadlineText}>
                    + Add a deadline
                  </Text>
                </TouchableOpacity>
              )}

              {/* Preview card */}
              {toNum(targetAmount) > 0 && toNum(monthlyAllocation) > 0 && (
                <View style={styles.previewCard}>
                  <Text style={styles.previewTitle}>Projection</Text>
                  <Text style={styles.previewText}>
                    At {`$${toNum(monthlyAllocation).toLocaleString()}`}/month,
                    you'll reach {`$${toNum(targetAmount).toLocaleString()}`} in{' '}
                    <Text style={styles.previewBold}>
                      {Math.ceil(
                        toNum(targetAmount) / toNum(monthlyAllocation),
                      )}{' '}
                      months
                    </Text>
                  </Text>
                </View>
              )}

              {/* Error */}
              {error && <Text style={styles.errorText}>{error}</Text>}
            </ScrollView>
          )}
        </Animated.View>

        {/* Bottom CTA (only on form step) */}
        {step === 1 && (
          <View style={styles.bottomCta}>
            <TouchableOpacity
              style={[
                styles.createButton,
                (!isFormValid || saving) && styles.buttonDisabled,
              ]}
              onPress={handleCreate}
              disabled={!isFormValid || saving}
            >
              {saving ? (
                <ActivityIndicator color={Colors.onSecondary} />
              ) : (
                <Text style={styles.createButtonText}>Create Goal</Text>
              )}
            </TouchableOpacity>
          </View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    paddingTop: 60,
    paddingHorizontal: 16,
    paddingBottom: 32,
  },

  // Nav
  navHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingRight: 16,
    marginLeft: -4,
  },
  backText: {
    fontFamily: 'Inter',
    fontSize: 16,
    fontWeight: '500',
    color: Colors.primary,
    marginLeft: 4,
  },

  scrollContent: {
    flexGrow: 1,
    paddingBottom: 24,
  },

  // Page header
  pageTitle: {
    fontFamily: 'Geist',
    fontSize: 28,
    fontWeight: '700',
    color: Colors.primary,
    marginBottom: 8,
    letterSpacing: -0.56,
  },
  pageSubtitle: {
    fontFamily: 'Inter',
    fontSize: 16,
    color: Colors.muted,
    marginBottom: 28,
    lineHeight: 24,
  },

  // Template grid
  templateGrid: {
    gap: 12,
  },
  templateCard: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1.5,
    borderColor: Colors.border,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 10,
    elevation: 1,
  },
  templateIcon: {
    fontSize: 28,
    marginBottom: 10,
  },
  templateLabel: {
    fontFamily: 'Geist',
    fontSize: 17,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: 4,
  },
  templateDesc: {
    fontFamily: 'Inter',
    fontSize: 14,
    color: Colors.muted,
    lineHeight: 20,
  },

  // Form inputs
  inputGroup: {
    marginBottom: 22,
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
  hintText: {
    fontFamily: 'Inter',
    fontSize: 12,
    color: Colors.muted,
    marginTop: 6,
    lineHeight: 18,
  },

  // Deadline
  deadlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  deadlineInput: {
    flex: 1,
    textAlign: 'center',
  },
  deadlineSeparator: {
    fontFamily: 'Geist',
    fontSize: 20,
    color: Colors.muted,
  },
  addDeadlineButton: {
    paddingVertical: 12,
    marginBottom: 12,
  },
  addDeadlineText: {
    fontFamily: 'Inter',
    fontSize: 14,
    fontWeight: '500',
    color: Colors.secondary,
  },

  // Preview card
  previewCard: {
    backgroundColor: Colors.surfaceContainer,
    borderRadius: 12,
    padding: 16,
    marginTop: 4,
    marginBottom: 8,
  },
  previewTitle: {
    fontFamily: 'Geist',
    fontSize: 13,
    fontWeight: '600',
    color: Colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  previewText: {
    fontFamily: 'Inter',
    fontSize: 14,
    color: Colors.text,
    lineHeight: 22,
  },
  previewBold: {
    fontWeight: '700',
    color: Colors.secondary,
  },

  // Error
  errorText: {
    fontFamily: 'Inter',
    fontSize: 14,
    color: Colors.error,
    textAlign: 'center',
    marginTop: 12,
  },

  // Bottom CTA
  bottomCta: {
    paddingTop: 16,
  },
  createButton: {
    backgroundColor: Colors.secondary,
    borderRadius: 10,
    paddingVertical: 16,
    alignItems: 'center',
  },
  createButtonText: {
    fontFamily: 'Geist',
    fontSize: 16,
    fontWeight: '600',
    color: Colors.onSecondary,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
});
