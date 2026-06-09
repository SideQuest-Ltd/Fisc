import { FirebaseFirestoreTypes } from '@react-native-firebase/firestore';

export interface Transaction {
  id: string;
  type: "income" | "expense";
  category: string;
  amount: number;
  note?: string;
  date: string;
  createdAt: string;
}

export interface Budget {
  monthlyIncome: number;
  housingExpense: number;
  transportExpense: number;
  foodExpense: number;
  subscriptionsExpense: number;
  otherExpense: number;
}

export interface UserProfile {
  name: string;
  onboarded: boolean;
  createdAt: string;
  budget: Budget;
}

// --- Quiz / Dashboard profile types ---

export interface FixedExpenses {
  rent: number;
  car: number;
  subscriptions: number;
  other: number;
}

export interface ProfileData {
  monthlyIncome: number;
  currentSavings: number;
  monthlySavingsGoal: number;
  totalSavingsGoal: number;
  fixedExpenses: FixedExpenses;
  generalExpenses: number;
  onboarded: boolean;
  quizUpdatedAt?: FirebaseFirestoreTypes.Timestamp;
}

export interface ExtraEntry {
  id: string;
  amount: number;
  label?: string;
  date: FirebaseFirestoreTypes.Timestamp;
}

// --- Multi-goal types ---

export type GoalTemplate = 'emergency' | 'trip' | 'debt' | 'custom';

export interface Goal {
  id: string;
  name: string;
  targetAmount: number;
  monthlyAllocation: number;
  templateType: GoalTemplate;
  createdAt: FirebaseFirestoreTypes.Timestamp;
  deadline?: FirebaseFirestoreTypes.Timestamp;
  completedAt?: FirebaseFirestoreTypes.Timestamp;
}
