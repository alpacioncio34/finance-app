/**
 * Every calculation that sums money lives here. Screens never add up transactions themselves.
 *
 * Transfers move money between the user's own accounts, so they change account balances
 * but never count as income or spending.
 *
 * All amounts are integer cents. Pure functions: they take the rows and return numbers.
 */

import { monthRange } from '@/lib/format';
import type { Account, BudgetView, Transaction } from '@/lib/types';

type Movement = Pick<Transaction, 'kind' | 'amount_cents' | 'account_id' | 'to_account_id'>;

/**
 * +amount for income, -amount for expense, 0 for a transfer: overall, nothing came in or went out.
 * With `accountId`, the effect on that one account, where a transfer does count.
 */
export function signedCents(tx: Movement, accountId?: number): number {
  if (tx.kind === 'transfer') {
    if (accountId === undefined) return 0;
    return (tx.to_account_id === accountId ? tx.amount_cents : 0) - (tx.account_id === accountId ? tx.amount_cents : 0);
  }
  if (accountId !== undefined && tx.account_id !== accountId) return 0;
  return tx.kind === 'income' ? tx.amount_cents : -tx.amount_cents;
}

/** Net effect of a list of transactions, overall or on one account. */
export function netCents(txs: Movement[], accountId?: number): number {
  return txs.reduce((sum, tx) => sum + signedCents(tx, accountId), 0);
}

function inMonth(tx: Transaction, month: string): boolean {
  const { start, end } = monthRange(month);
  return tx.date >= start && tx.date < end; // ISO dates compare correctly as strings
}

/** Income and expense for the month. */
export function monthTotals(txs: Transaction[], month: string): { income: number; expense: number } {
  let income = 0;
  let expense = 0;
  for (const tx of txs) {
    if (!inMonth(tx, month)) continue;
    if (tx.kind === 'income') income += tx.amount_cents;
    else if (tx.kind === 'expense') expense += tx.amount_cents;
  }
  return { income, expense };
}

/** Expense total per category id for the month. Uncategorised spending is under `null`. */
export function spendingByCategory(txs: Transaction[], month: string): Map<number | null, number> {
  const totals = new Map<number | null, number>();
  for (const tx of txs) {
    if (tx.kind !== 'expense' || !inMonth(tx, month)) continue;
    totals.set(tx.category_id, (totals.get(tx.category_id) ?? 0) + tx.amount_cents);
  }
  return totals;
}

/** Current balance of every account: initial balance + Σ income − Σ expense + transfers in − transfers out. */
export function accountBalances(accounts: Account[], txs: Transaction[]): Map<number, number> {
  const balances = new Map(accounts.map((a) => [a.id, a.initial_balance_cents]));
  const add = (id: number, cents: number) => {
    const balance = balances.get(id);
    if (balance !== undefined) balances.set(id, balance + cents);
  };
  for (const tx of txs) {
    add(tx.account_id, signedCents(tx, tx.account_id));
    if (tx.to_account_id !== null) add(tx.to_account_id, signedCents(tx, tx.to_account_id));
  }
  return balances;
}

/** The sum of all account balances. */
export function netWorth(accounts: { balance_cents: number }[]): number {
  return accounts.reduce((sum, a) => sum + a.balance_cents, 0);
}

export function budgetTotals(budgets: BudgetView[]): { limit: number; spent: number } {
  return budgets.reduce((sum, b) => ({ limit: sum.limit + b.limit_cents, spent: sum.spent + b.spent_cents }), { limit: 0, spent: 0 });
}
