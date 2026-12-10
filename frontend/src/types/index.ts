export type TransactionType = 'income' | 'expense';

export interface User {
  id: number;
  name: string;
  email: string;
  reminder_enabled: boolean;
  reminder_time: string;
  created_at: string;
}

export interface Category {
  id: number;
  user_id: number;
  name: string;
  type: TransactionType;
  created_at: string;
}

export interface Transaction {
  id: number;
  user_id: number;
  category_id: number;
  category?: Category;
  type: TransactionType;
  amount: number;
  transaction_date: string;
  note: string;
  created_at: string;
  updated_at: string;
}

export interface Budget {
  id: number;
  user_id: number;
  category_id: number | null;
  category?: Category;
  category_name: string;
  month: number;
  year: number;
  amount_limit: number;
  spent_amount: number;
  remaining_amount: number;
  percentage: number;
  status: 'safe' | 'warning' | 'danger';
}

export interface BudgetAlert {
  budget_id: number;
  category_name: string;
  amount_limit: number;
  spent_amount: number;
  percentage: number;
  is_exceeded: boolean;
}

export interface DailyReminderStatus {
  enabled: boolean;
  time: string;
  has_transaction_today: boolean;
  should_remind: boolean;
}

export interface DashboardSummary {
  month: number;
  year: number;
  current_balance: number;
  monthly_income: number;
  monthly_expense: number;
  budget_alerts: BudgetAlert[];
  daily_reminder: DailyReminderStatus;
  recent_transactions: Transaction[];
}

export interface TrendPoint {
  label: string;
  income: number;
  expense: number;
}

export interface CategoryProportion {
  category_id: number;
  category_name: string;
  total_amount: number;
  percentage: number;
}

export interface DashboardCharts {
  period: 'daily' | 'monthly' | 'yearly';
  trend: TrendPoint[];
  category_proportion: CategoryProportion[];
}

export interface APIResponse<T> {
  status: 'success' | 'error';
  message: string;
  data: T;
}
