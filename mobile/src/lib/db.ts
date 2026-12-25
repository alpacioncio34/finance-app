/**
 * The app's data layer. Everything is stored on the device, in AsyncStorage (SQLite on phones,
 * localStorage on the web and desktop). There is no server.
 *
 * How it works:
 * - `initDb()` loads the saved data once at startup into memory. Reads are then synchronous work
 *   on that copy, and every method still returns a Promise.
 * - Every write goes through `update()`: it builds a new copy, saves it, and only then makes it the current one.
 *   If the save fails the app keeps the last saved data, so the screen never shows something that isn't stored.
 *   Writes run one after another, so a slow save can't overwrite a newer one.
 * - In a browser the app can be open in several tabs. Each write starts from what is saved, not from this tab's copy,
 *   and a change made in one tab shows up in the others.
 * - Stored rows are never changed in place. React skips re-rendering a row whose object is the same as before.
 * - What a valid row looks like is in rules.ts. Errors are thrown as Error with a message meant for the user.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

import { centsToInput, currentMonth, formatMoney, monthRange, shiftMonth, todayISO } from '@/lib/format';
import { accountBalances, monthTotals, netWorth, signedCents, spendingByCategory } from '@/lib/money';
import { addDue, nextAfter } from '@/lib/recurring';
import { cleanAccount, cleanBudget, cleanCategory, cleanRecurring, cleanTransaction, upgradeStore, type AccountInput } from '@/lib/rules';
import type {
  Account,
  AccountView,
  Budget,
  BudgetView,
  Category,
  CategoryInput,
  CategoryKind,
  Dashboard,
  Every,
  Recurring,
  Store,
  Transaction,
  TransactionInput,
  TxKind,
} from '@/lib/types';

const STORAGE_KEY = 'finance.v2';
/** Before transfers and repeating transactions existed. Read once, to bring its data over. */
const OLD_KEY = 'finance.v1';
const inBrowser = typeof document !== 'undefined';

/** Default categories, copied into a fresh store. */
const DEFAULT_CATEGORIES: CategoryInput[] = [
  { name: 'Groceries', kind: 'expense', color: '#22c55e', icon: 'cart' },
  { name: 'Rent', kind: 'expense', color: '#6366f1', icon: 'home' },
  { name: 'Transport', kind: 'expense', color: '#0ea5e9', icon: 'bus' },
  { name: 'Eating out', kind: 'expense', color: '#f97316', icon: 'restaurant' },
  { name: 'Leisure', kind: 'expense', color: '#ec4899', icon: 'game-controller' },
  { name: 'Travel', kind: 'expense', color: '#14b8a6', icon: 'airplane' },
  { name: 'Subscriptions', kind: 'expense', color: '#a855f7', icon: 'repeat' },
  { name: 'Health', kind: 'expense', color: '#ef4444', icon: 'medkit' },
  { name: 'Education', kind: 'expense', color: '#eab308', icon: 'school' },
  { name: 'Other', kind: 'expense', color: '#64748b', icon: 'ellipsis-horizontal' },
  { name: 'Salary', kind: 'income', color: '#16a34a', icon: 'briefcase' },
  { name: 'Scholarship', kind: 'income', color: '#0891b2', icon: 'ribbon' },
  { name: 'Gifts', kind: 'income', color: '#db2777', icon: 'gift' },
  { name: 'Other income', kind: 'income', color: '#475569', icon: 'cash' },
];

let store: Store | null = null;
let lastWrite: Promise<unknown> = Promise.resolve();
const listeners = new Set<() => void>();

function freshStore(): Store {
  return {
    accounts: [],
    categories: DEFAULT_CATEGORIES.map((c, i) => ({ ...c, id: i + 1 })),
    transactions: [],
    budgets: [],
    recurring: [],
  };
}

function current(): Store {
  if (!store) throw new Error('Data is not loaded yet');
  return store;
}

function setCurrent(next: Store) {
  store = next;
  listeners.forEach((listener) => listener());
}

/** Calls `listener` after every change to the data. Returns the function that stops it. */
export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** What is saved right now, or null if nothing is. Throws if the saved text can't be read, rather than replacing it. */
async function readSaved(): Promise<Store | null> {
  const raw = (await AsyncStorage.getItem(STORAGE_KEY)) ?? (await AsyncStorage.getItem(OLD_KEY));
  return raw === null ? null : upgradeStore(JSON.parse(raw));
}

/** Keeps two browser tabs from writing at the same moment. Phones have a single copy of the app running. */
function exclusively<T>(work: () => Promise<T>): Promise<T> {
  if (!inBrowser || !navigator.locks) return work();
  return navigator.locks.request(STORAGE_KEY, work) as Promise<T>;
}

/**
 * The only way to change data. `change` returns the parts of the store that are different (as new arrays)
 * and the value to hand back. Throwing inside it cancels the write.
 */
function update<T>(change: (s: Store) => { patch: Partial<Store>; result: T }): Promise<T> {
  const write = lastWrite.then(() =>
    exclusively(async () => {
      const before = (inBrowser && (await readSaved())) || current();
      const { patch, result } = change(before);
      const next = { ...before, ...patch };
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setCurrent(next);
      return result;
    }),
  );
  // A failed write is reported to its caller, and must not block the ones after it
  lastWrite = write.catch(() => undefined);
  return write;
}

function replaceById<T extends { id: number }>(rows: T[], row: T): T[] {
  return rows.map((r) => (r.id === row.id ? row : r));
}

function nextId(rows: { id: number }[]): number {
  return rows.reduce((max, r) => Math.max(max, r.id), 0) + 1;
}

function find<T extends { id: number }>(rows: T[], id: number, what: string): T {
  const row = rows.find((r) => r.id === id);
  if (!row) throw new Error(`${what} not found. It may have been deleted.`);
  return row;
}

/** Load the saved data. Call once at startup, before any screen reads. */
export async function initDb(): Promise<void> {
  if (store) return;
  store = await readSaved();
  if (!store || (await AsyncStorage.getItem(STORAGE_KEY)) === null) {
    const first = store ?? freshStore();
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(first));
    store = first;
  }
  if (inBrowser) {
    // Ask the browser not to clear this site's data when space runs low. Only once there is something to lose
    if (store.accounts.length) void navigator.storage?.persist?.().catch(() => false);
    // Fires only for changes made by other tabs
    window.addEventListener('storage', (e) => {
      if (e.key !== STORAGE_KEY || e.newValue === null) return;
      readSaved().then((saved) => saved && setCurrent(saved), () => undefined);
    });
  }
  // If this can't be saved, for example because storage is full, the app must still open. It is tried again later
  await db.addDueTransactions().catch(() => undefined);
}

function withBalance(s: Store, accounts: Account[]): AccountView[] {
  const balances = accountBalances(accounts, s.transactions);
  return accounts.map((a) => ({ ...a, balance_cents: balances.get(a.id) ?? a.initial_balance_cents }));
}

function sortByDateDesc(txs: Transaction[]): Transaction[] {
  return [...txs].sort((a, b) => (a.date === b.date ? b.id - a.id : a.date < b.date ? 1 : -1));
}

function budgetView(s: Store, b: Budget, spent: Map<number | null, number>): BudgetView {
  const cat = s.categories.find((c) => c.id === b.category_id);
  return {
    ...b,
    category_name: cat?.name ?? 'Unknown',
    category_color: cat?.color ?? '#64748b',
    category_icon: cat?.icon ?? 'help',
    spent_cents: spent.get(b.category_id) ?? 0,
  };
}

/** Lower case and without accents, so "cafe" finds "Café". */
function plain(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/** Every word of the search must appear in the description, category, accounts or amount. */
function matcher(s: Store, search: string): (t: Transaction) => boolean {
  const words = plain(search).split(/\s+/).filter(Boolean);
  const accounts = new Map(s.accounts.map((a) => [a.id, a.name]));
  const categories = new Map(s.categories.map((c) => [c.id, c.name]));
  return (t) => {
    const text = plain(
      [
        t.description,
        t.kind === 'transfer' ? 'transfer' : '',
        categories.get(t.category_id ?? 0) ?? '',
        accounts.get(t.account_id) ?? '',
        accounts.get(t.to_account_id ?? 0) ?? '',
        formatMoney(t.amount_cents),
        centsToInput(t.amount_cents),
      ].join(' '),
    );
    return words.every((w) => text.includes(w));
  };
}

function checkCategoryName(s: Store, input: CategoryInput, id?: number) {
  const taken = s.categories.some((c) => c.id !== id && c.kind === input.kind && plain(c.name) === plain(input.name));
  if (taken) throw new Error(`There is already a category called "${input.name}".`);
}

// ---------- The data methods ----------

export const db = {
  // ----- Accounts -----
  async accounts(): Promise<AccountView[]> {
    const s = current();
    return withBalance(s, s.accounts);
  },

  async account(id: number): Promise<AccountView> {
    const s = current();
    return withBalance(s, [find(s.accounts, id, 'Account')])[0];
  },

  /** The account of the newest entry, to preselect it in the next one. */
  async lastUsedAccountId(): Promise<number | null> {
    const s = current();
    const newest = s.transactions.reduce<Transaction | null>((best, t) => (best && best.id > t.id ? best : t), null);
    return newest?.account_id ?? s.accounts[0]?.id ?? null;
  },

  createAccount(input: AccountInput): Promise<AccountView> {
    return update((s) => {
      const acc: Account = { id: nextId(s.accounts), ...cleanAccount(input) };
      return { patch: { accounts: [...s.accounts, acc] }, result: withBalance(s, [acc])[0] };
    });
  },

  updateAccount(id: number, patch: Partial<AccountInput>): Promise<AccountView> {
    return update((s) => {
      const acc: Account = { id, ...cleanAccount({ ...find(s.accounts, id, 'Account'), ...patch }) };
      return { patch: { accounts: replaceById(s.accounts, acc) }, result: withBalance(s, [acc])[0] };
    });
  },

  /**
   * Deletes the account and all of its transactions, including repeating ones. The other side of each transfer keeps
   * its balance: what the transfer added or took away is moved into that account's starting balance.
   */
  deleteAccount(id: number): Promise<void> {
    return update((s) => {
      find(s.accounts, id, 'Account');
      const uses = (t: { account_id: number; to_account_id: number | null }) => t.account_id === id || t.to_account_id === id;
      const transfers = s.transactions.filter((t) => t.kind === 'transfer' && uses(t));
      return {
        patch: {
          accounts: s.accounts
            .filter((a) => a.id !== id)
            .map((a) => {
              const moved = transfers.reduce((sum, t) => sum + signedCents(t, a.id), 0);
              return moved === 0 ? a : { ...a, initial_balance_cents: a.initial_balance_cents + moved };
            }),
          transactions: s.transactions.filter((t) => !uses(t)),
          recurring: s.recurring.filter((r) => !uses(r)),
        },
        result: undefined,
      };
    });
  },

  // ----- Categories -----
  async categories(kind?: CategoryKind): Promise<Category[]> {
    return current()
      .categories.filter((c) => !kind || c.kind === kind)
      .sort((a, b) => a.name.localeCompare(b.name));
  },

  /** A category and how many transactions use it. */
  async category(id: number): Promise<Category & { uses: number }> {
    const s = current();
    return { ...find(s.categories, id, 'Category'), uses: s.transactions.filter((t) => t.category_id === id).length };
  },

  createCategory(input: CategoryInput): Promise<Category> {
    return update((s) => {
      const cat: Category = { id: nextId(s.categories), ...cleanCategory(input) };
      checkCategoryName(s, cat);
      return { patch: { categories: [...s.categories, cat] }, result: cat };
    });
  },

  /** The kind can't change: the category's transactions depend on it. */
  updateCategory(id: number, patch: Partial<Omit<CategoryInput, 'kind'>>): Promise<Category> {
    return update((s) => {
      const old = find(s.categories, id, 'Category');
      const cat: Category = { id, ...cleanCategory({ ...old, ...patch, kind: old.kind }) };
      checkCategoryName(s, cat, id);
      return { patch: { categories: replaceById(s.categories, cat) }, result: cat };
    });
  },

  /** Deletes the category and its budgets. Its transactions stay, without a category. */
  deleteCategory(id: number): Promise<void> {
    return update((s) => {
      find(s.categories, id, 'Category');
      const clear = <T extends { category_id: number | null }>(row: T): T => (row.category_id === id ? { ...row, category_id: null } : row);
      return {
        patch: {
          categories: s.categories.filter((c) => c.id !== id),
          budgets: s.budgets.filter((b) => b.category_id !== id),
          transactions: s.transactions.map(clear),
          recurring: s.recurring.map(clear),
        },
        result: undefined,
      };
    });
  },

  // ----- Transactions -----
  /** Newest first. `search` looks at descriptions, categories, accounts and amounts. */
  async transactions(filters: { month?: string; account_id?: number; kind?: TxKind; search?: string } = {}): Promise<Transaction[]> {
    const { month, account_id, kind, search } = filters;
    const s = current();
    const range = month ? monthRange(month) : null;
    const matches = search?.trim() ? matcher(s, search) : null;
    return sortByDateDesc(
      s.transactions.filter(
        (t) =>
          (!range || (t.date >= range.start && t.date < range.end)) &&
          (account_id === undefined || t.account_id === account_id || t.to_account_id === account_id) &&
          (!kind || t.kind === kind) &&
          (!matches || matches(t)),
      ),
    );
  },

  async transaction(id: number): Promise<Transaction> {
    return find(current().transactions, id, 'Transaction');
  },

  /** With `every`, the transaction also repeats: any dates already past are added straight away. */
  createTransaction(input: TransactionInput, every?: Every): Promise<Transaction> {
    return update((s) => {
      const tx: Transaction = { id: nextId(s.transactions), ...cleanTransaction(s, input) };
      const transactions = [...s.transactions, tx];
      if (!every) return { patch: { transactions }, result: tx };
      const { date, ...movement } = input;
      const rule: Recurring = {
        id: nextId(s.recurring),
        ...cleanRecurring(s, { ...movement, every, start_date: date, next_date: nextAfter(date, every, date) }),
      };
      const next = { ...s, transactions, recurring: [...s.recurring, rule] };
      return { patch: addDue(next, todayISO()) ?? next, result: tx };
    });
  },

  updateTransaction(id: number, patch: Partial<TransactionInput>): Promise<Transaction> {
    return update((s) => {
      const tx: Transaction = { id, ...cleanTransaction(s, { ...find(s.transactions, id, 'Transaction'), ...patch }) };
      return { patch: { transactions: replaceById(s.transactions, tx) }, result: tx };
    });
  },

  deleteTransaction(id: number): Promise<void> {
    return update((s) => {
      find(s.transactions, id, 'Transaction');
      return { patch: { transactions: s.transactions.filter((t) => t.id !== id) }, result: undefined };
    });
  },

  // ----- Repeating transactions -----
  /** Soonest first. */
  async recurring(): Promise<Recurring[]> {
    return [...current().recurring].sort((a, b) => (a.next_date < b.next_date ? -1 : a.next_date > b.next_date ? 1 : a.id - b.id));
  },

  async recurringOne(id: number): Promise<Recurring> {
    return find(current().recurring, id, 'Repeating transaction');
  },

  /** Affects future dates only: transactions already added stay as they are. */
  updateRecurring(id: number, input: Omit<Recurring, 'id' | 'start_date'>): Promise<void> {
    return update((s) => {
      const old = find(s.recurring, id, 'Repeating transaction');
      // A new date or period starts a new series. Otherwise keep the original day of the month.
      const sameSeries = old.every === input.every && old.next_date === input.next_date;
      const rule: Recurring = { id, ...cleanRecurring(s, { ...input, start_date: sameSeries ? old.start_date : input.next_date }) };
      const next = { ...s, recurring: replaceById(s.recurring, rule) };
      return { patch: addDue(next, todayISO()) ?? next, result: undefined };
    });
  },

  /** Stops the repetition. Transactions already added stay. */
  deleteRecurring(id: number): Promise<void> {
    return update((s) => ({ patch: { recurring: s.recurring.filter((r) => r.id !== id) }, result: undefined }));
  },

  /** Adds the repeating transactions whose date has arrived. Runs at startup and whenever the app comes back to the front. */
  async addDueTransactions(): Promise<void> {
    const today = todayISO();
    if (!addDue(current(), today)) return;
    await update((s) => ({ patch: addDue(s, today) ?? {}, result: undefined }));
  },

  // ----- Budgets -----
  async budgets(month: string): Promise<BudgetView[]> {
    const s = current();
    const spent = spendingByCategory(s.transactions, month);
    return s.budgets
      .filter((b) => b.month === month)
      .map((b) => budgetView(s, b, spent))
      .sort((a, b) => a.category_name.localeCompare(b.category_name));
  },

  /** Creates the budget, or changes the limit if the category already has one that month. */
  setBudget(input: Omit<Budget, 'id'>): Promise<BudgetView> {
    return update((s) => {
      const clean = cleanBudget(s, input);
      const old = s.budgets.find((b) => b.category_id === clean.category_id && b.month === clean.month);
      const budget: Budget = { id: old?.id ?? nextId(s.budgets), ...clean };
      return {
        patch: { budgets: old ? replaceById(s.budgets, budget) : [...s.budgets, budget] },
        result: budgetView(s, budget, spendingByCategory(s.transactions, clean.month)),
      };
    });
  },

  /** Copies budgets from one month to another. Categories already budgeted in the target month are skipped. */
  async copyBudgets(fromMonth: string, toMonth: string): Promise<BudgetView[]> {
    await update((s) => {
      const already = new Set(s.budgets.filter((b) => b.month === toMonth).map((b) => b.category_id));
      const firstId = nextId(s.budgets);
      const copies = s.budgets
        .filter((b) => b.month === fromMonth && !already.has(b.category_id))
        .map((b, i) => ({ ...b, id: firstId + i, month: toMonth }));
      return { patch: { budgets: [...s.budgets, ...copies] }, result: undefined };
    });
    return db.budgets(toMonth);
  },

  /** The limit a category has that month, or null if it has no budget. */
  async budgetFor(categoryId: number, month: string): Promise<Budget | null> {
    return current().budgets.find((b) => b.category_id === categoryId && b.month === month) ?? null;
  },

  deleteBudget(id: number): Promise<void> {
    return update((s) => {
      find(s.budgets, id, 'Budget');
      return { patch: { budgets: s.budgets.filter((b) => b.id !== id) }, result: undefined };
    });
  },

  // ----- Overview -----
  async dashboard(month: string = currentMonth(), monthsBack = 6): Promise<Dashboard> {
    const s = current();
    const { income, expense } = monthTotals(s.transactions, month);
    const cats = new Map(s.categories.map((c) => [c.id, c]));
    const spending = [...spendingByCategory(s.transactions, month)]
      .map(([cid, total]) => {
        const cat = cid === null ? undefined : cats.get(cid);
        return { category_id: cid, name: cat?.name ?? 'No category', color: cat?.color ?? '#94a3b8', amount_cents: total };
      })
      .sort((a, b) => b.amount_cents - a.amount_cents);

    const trend = [];
    for (let i = monthsBack - 1; i >= 0; i--) {
      const m = shiftMonth(month, -i);
      const t = monthTotals(s.transactions, m);
      trend.push({ month: m, income_cents: t.income, expense_cents: t.expense });
    }

    return {
      month,
      total_balance_cents: netWorth(withBalance(s, s.accounts)),
      income_cents: income,
      expense_cents: expense,
      net_cents: income - expense,
      spending_by_category: spending,
      trend,
      recent: sortByDateDesc(s.transactions).slice(0, 5),
    };
  },

  // ----- Device data -----
  /** Counts for the settings screen. */
  async stats(): Promise<Record<keyof Store, number>> {
    const s = current();
    return {
      accounts: s.accounts.length,
      categories: s.categories.length,
      transactions: s.transactions.length,
      budgets: s.budgets.length,
      recurring: s.recurring.length,
    };
  },

  /** Everything, for a backup file. */
  async exportAll(): Promise<Store> {
    return current();
  },

  /** Replaces everything with the contents of a backup, which must already have been checked by `parseStore`. */
  importAll(data: Store): Promise<void> {
    return update(() => ({ patch: { ...data, ...addDue(data, todayISO()) }, result: undefined }));
  },

  /** Deletes everything and restores the default categories. */
  async eraseAll(): Promise<void> {
    await update(() => ({ patch: freshStore(), result: undefined }));
    await AsyncStorage.removeItem(OLD_KEY);
  },
};
