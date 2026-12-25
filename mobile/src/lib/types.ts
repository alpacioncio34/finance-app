// Domain types. Everything lives on the device (see db.ts); these describe what the screens work with.

export type CategoryKind = 'income' | 'expense';
/** A transfer moves money between two of the user's own accounts: it is neither income nor spending. */
export type TxKind = CategoryKind | 'transfer';
export type AccountType = 'checking' | 'savings' | 'cash' | 'credit' | 'investment';
/** How often a repeating transaction happens. */
export type Every = 'week' | 'month' | 'year';

/** What is stored: the balance is computed, never saved (see money.ts). */
export interface Account {
  id: number;
  name: string;
  type: AccountType;
  currency: string;
  initial_balance_cents: number;
}

/** An account with its current balance worked out. */
export interface AccountView extends Account {
  balance_cents: number;
}

export interface Category {
  id: number;
  name: string;
  kind: CategoryKind;
  color: string;
  icon: string;
}

export type CategoryInput = Omit<Category, 'id'>;

export interface Transaction {
  id: number;
  /** For a transfer, the account the money leaves. */
  account_id: number;
  /** Only for transfers: the account the money arrives in. Otherwise null. */
  to_account_id: number | null;
  /** Always null for transfers. */
  category_id: number | null;
  kind: TxKind;
  /** Always positive; `kind` gives the direction. */
  amount_cents: number;
  date: string; // YYYY-MM-DD
  description: string;
}

export type TransactionInput = Omit<Transaction, 'id'>;

/** A transaction that repeats. The app adds a normal transaction each time `next_date` arrives. */
export interface Recurring extends Omit<TransactionInput, 'date'> {
  id: number;
  every: Every;
  /** Fixes the day of the month: one that starts on the 31st falls on the last day of shorter months. */
  start_date: string;
  next_date: string;
}

export interface Budget {
  id: number;
  category_id: number;
  month: string; // YYYY-MM
  limit_cents: number;
}

/** A budget with its category's looks and what has been spent so far. */
export interface BudgetView extends Budget {
  category_name: string;
  category_color: string;
  category_icon: string;
  spent_cents: number;
}

export interface Dashboard {
  month: string;
  total_balance_cents: number;
  income_cents: number;
  expense_cents: number;
  net_cents: number;
  spending_by_category: { category_id: number | null; name: string; color: string; amount_cents: number }[];
  trend: { month: string; income_cents: number; expense_cents: number }[];
  recent: Transaction[];
}

/** Everything the app stores, and what a backup file contains. */
export interface Store {
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  recurring: Recurring[];
}
