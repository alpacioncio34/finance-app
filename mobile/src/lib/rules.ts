/**
 * The rules every stored row must follow. db.ts applies them on each write, and `parseStore` applies them
 * to a whole backup file before it replaces the user's data. Errors carry a message meant for the user.
 */

import { isValidISODate } from '@/lib/format';
import type { Account, AccountType, Budget, Category, CategoryInput, Every, Recurring, Store, Transaction, TransactionInput } from '@/lib/types';

const ACCOUNT_TYPES: AccountType[] = ['checking', 'savings', 'cash', 'credit', 'investment'];
const PERIODS: Every[] = ['week', 'month', 'year'];
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
/** One billion euros. Keeps every sum far inside the range where whole numbers are exact. */
export const MAX_CENTS = 100_000_000_000;

export type AccountInput = Omit<Account, 'id'>;
type Refs = Pick<Store, 'accounts' | 'categories'>;

function isAmount(value: unknown): value is number {
  return Number.isInteger(value) && Math.abs(value as number) <= MAX_CENTS;
}

export function cleanAccount(input: AccountInput): AccountInput {
  const name = input.name.trim();
  if (name.length < 1 || name.length > 80) throw new Error('Account name must be 1 to 80 characters.');
  if (!ACCOUNT_TYPES.includes(input.type)) throw new Error('Unknown account type.');
  if (!isAmount(input.initial_balance_cents)) throw new Error('That balance is not a valid amount.');
  if (!/^[A-Z]{3}$/.test(input.currency)) throw new Error('Unknown currency.');
  return { name, type: input.type, currency: input.currency, initial_balance_cents: input.initial_balance_cents };
}

export function cleanCategory(input: CategoryInput): CategoryInput {
  const name = input.name.trim();
  if (name.length < 1 || name.length > 40) throw new Error('Category name must be 1 to 40 characters.');
  if (input.kind !== 'income' && input.kind !== 'expense') throw new Error('A category is either for spending or for income.');
  if (!/^#[0-9a-f]{6}$/i.test(input.color)) throw new Error('Unknown category colour.');
  if (typeof input.icon !== 'string' || !/^[a-z0-9-]{1,40}$/.test(input.icon)) throw new Error('Unknown category icon.');
  return { name, kind: input.kind, color: input.color, icon: input.icon };
}

/** Everything about a transaction except its date, which repeating ones don't have. */
function cleanMovement(s: Refs, t: Omit<TransactionInput, 'date'>): Omit<TransactionInput, 'date'> {
  const description = t.description.trim();
  if (!isAmount(t.amount_cents) || t.amount_cents <= 0) throw new Error('Amount must be greater than 0 and at most a billion.');
  if (description.length > 200) throw new Error('Description is too long (200 characters at most).');
  if (!s.accounts.some((a) => a.id === t.account_id)) throw new Error('Account does not exist.');
  const base = { account_id: t.account_id, amount_cents: t.amount_cents, description };

  if (t.kind === 'transfer') {
    if (!s.accounts.some((a) => a.id === t.to_account_id)) throw new Error('Pick the account the money goes to.');
    if (t.to_account_id === t.account_id) throw new Error('Pick two different accounts.');
    return { ...base, kind: 'transfer', to_account_id: t.to_account_id, category_id: null };
  }
  if (t.kind !== 'income' && t.kind !== 'expense') throw new Error('Unknown kind of transaction.');
  if (t.category_id !== null) {
    const cat = s.categories.find((c) => c.id === t.category_id);
    if (!cat) throw new Error('Category does not exist.');
    if (cat.kind !== t.kind) throw new Error(`Category '${cat.name}' is for ${cat.kind}, not ${t.kind}.`);
  }
  return { ...base, kind: t.kind, to_account_id: null, category_id: t.category_id };
}

function checkDate(date: string) {
  if (!isValidISODate(date) || date < '1970') throw new Error('That date is not valid.');
}

export function cleanTransaction(s: Refs, t: TransactionInput): TransactionInput {
  checkDate(t.date);
  return { ...cleanMovement(s, t), date: t.date };
}

export function cleanRecurring(s: Refs, r: Omit<Recurring, 'id'>): Omit<Recurring, 'id'> {
  if (!PERIODS.includes(r.every)) throw new Error('Unknown repeat period.');
  checkDate(r.start_date);
  checkDate(r.next_date);
  if (r.next_date < r.start_date) throw new Error('The next date is before the first one.');
  return { ...cleanMovement(s, r), every: r.every, start_date: r.start_date, next_date: r.next_date };
}

export function cleanBudget(s: Pick<Store, 'categories'>, b: Omit<Budget, 'id'>): Omit<Budget, 'id'> {
  if (!MONTH.test(b.month)) throw new Error('Month must look like 2026-10.');
  if (!isAmount(b.limit_cents) || b.limit_cents <= 0) throw new Error('Limit must be greater than 0 and at most a billion.');
  const cat = s.categories.find((c) => c.id === b.category_id);
  if (!cat) throw new Error('Category does not exist.');
  if (cat.kind !== 'expense') throw new Error('Budgets can only be set on expense categories.');
  return { category_id: b.category_id, month: b.month, limit_cents: b.limit_cents };
}

/** Brings data saved by the first version (`finance.v1`: no transfers, no repeating transactions) up to date. */
export function upgradeStore(value: unknown): Store {
  const v = value as Partial<Store> | null;
  if (!v || ![v.accounts, v.categories, v.transactions, v.budgets].every(Array.isArray)) {
    throw new Error('The saved data is not in the expected format.');
  }
  return {
    accounts: v.accounts!,
    categories: v.categories!,
    transactions: v.transactions!.map((t: Transaction) => (t?.to_account_id === undefined ? { ...t, to_account_id: null } : t)),
    budgets: v.budgets!,
    recurring: Array.isArray(v.recurring) ? v.recurring : [],
  };
}

/** Checks every row of data that came from outside the app. Throws, naming the first bad row, instead of dropping anything. */
export function parseStore(value: unknown): Store {
  const raw = upgradeStore(value);

  function rows<T extends { id: number }>(name: string, list: T[], clean: (row: T) => Omit<T, 'id'>): T[] {
    const ids = new Set<number>();
    return list.map((row, i) => {
      try {
        if (!Number.isSafeInteger(row.id) || row.id <= 0 || ids.has(row.id)) throw new Error('Its id is missing or repeated.');
        ids.add(row.id);
        return { id: row.id, ...clean(row) } as T;
      } catch (e) {
        // A TypeError here means a field is missing or has the wrong type
        const why = e instanceof Error && !(e instanceof TypeError) ? e.message : 'A field is missing or wrong.';
        throw new Error(`${name} ${i + 1} is not valid. ${why}`);
      }
    });
  }

  const accounts = rows<Account>('Account', raw.accounts, cleanAccount);
  const categories = rows<Category>('Category', raw.categories, cleanCategory);
  const refs = { accounts, categories };
  const budgeted = new Set<string>();
  return {
    ...refs,
    transactions: rows<Transaction>('Transaction', raw.transactions, (t) => cleanTransaction(refs, t)),
    budgets: rows<Budget>('Budget', raw.budgets, (b) => {
      const key = `${b.category_id} ${b.month}`;
      if (budgeted.has(key)) throw new Error('Its category already has a budget that month.');
      budgeted.add(key);
      return cleanBudget(refs, b);
    }),
    recurring: rows<Recurring>('Repeating transaction', raw.recurring, (r) => cleanRecurring(refs, r)),
  };
}
