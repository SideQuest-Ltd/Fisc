import { GoalTemplate } from '../types';

export interface GoalTemplateConfig {
  type: GoalTemplate;
  label: string;
  icon: string;
  description: string;
  /** Whether the template includes a deadline field by default */
  hasDeadline: boolean;
  /** Default goal name when this template is selected */
  defaultName: string;
}

export const GOAL_TEMPLATES: GoalTemplateConfig[] = [
  {
    type: 'emergency',
    label: 'Emergency Fund',
    icon: '🛡️',
    description: '3–6 months of expenses, auto-calculated',
    hasDeadline: false,
    defaultName: 'Emergency Fund',
  },
  {
    type: 'trip',
    label: 'Trip / Large Purchase',
    icon: '✈️',
    description: 'Custom target with a deadline',
    hasDeadline: true,
    defaultName: 'Trip',
  },
  {
    type: 'debt',
    label: 'Debt Payoff',
    icon: '💳',
    description: 'Target = balance, shows payoff date',
    hasDeadline: false,
    defaultName: 'Debt Payoff',
  },
  {
    type: 'custom',
    label: 'Custom',
    icon: '🎯',
    description: 'Start from scratch',
    hasDeadline: false,
    defaultName: '',
  },
];

/**
 * Calculate the suggested emergency fund target.
 * Formula: 3 × (fixed expenses + general spending).
 */
export const calcEmergencyTarget = (
  fixedTotal: number,
  generalExpenses: number,
): number => {
  return 3 * (fixedTotal + generalExpenses);
};
