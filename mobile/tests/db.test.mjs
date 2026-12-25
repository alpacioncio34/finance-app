import assert from 'node:assert/strict';
import { test } from 'node:test';

import { db, initDb, subscribe } from '@/lib/db';
import { shiftDay, todayISO } from '@/lib/format';

import { control, saved } from './storage.mjs';

// One store for the whole file, so the tests run in order. It starts with data from the first version of the app.
saved.set(
  'finance.v1',
  JSON.stringify({
    accounts: [{ id: 1, name: 'Bank', type: 'checking', currency: 'EUR', initial_balance_cents: 100000 }],
    categories: [
      { id: 1, name: 'Groceries', kind: 'expense', color: '#22c55e', icon: 'cart' },
      { id: 2, name: 'Salary', kind: 'income', color: '#16a34a', icon: 'briefcase' },
    ],
    transactions: [{ id: 1, account_id: 1, category_id: 1, kind: 'expense', amount_cents: 2500, date: '2026-11-02', description: 'Café Sol' }],
    budgets: [{ id: 1, category_id: 1, month: '2026-11', limit_cents: 20000 }],
  }),
);
const stored = () => JSON.parse(saved.get('finance.v2'));
const balance = async (id) => (await db.account(id)).balance_cents;
const base = { account_id: 1, to_account_id: null, category_id: null, kind: 'expense', amount_cents: 1000, date: '2026-12-01', description: '' };

test('data from the first version is brought over and the original is kept', async () => {
  await initDb();
  assert.equal(await balance(1), 97500);
  assert.equal((await db.transaction(1)).to_account_id, null);
  assert.deepEqual(stored().recurring, []);
  assert.ok(saved.has('finance.v1'));
});

test('a failed save changes nothing and does not block the next one', async () => {
  control.failNext = true;
  await assert.rejects(db.createTransaction(base), /full/);
  assert.equal((await db.transactions()).length, 1);
  const tx = await db.createTransaction(base);
  assert.equal(tx.id, 2);
  assert.equal(await balance(1), 96500);
});

test('writes started together all land', async () => {
  await Promise.all([1, 2, 3].map((n) => db.createTransaction({ ...base, amount_cents: n, description: `burst ${n}` })));
  assert.equal(new Set(stored().transactions.map((t) => t.id)).size, 5);
  await Promise.all((await db.transactions({ search: 'burst' })).map((t) => db.deleteTransaction(t.id)));
  assert.equal(stored().transactions.length, 2);
});

test('deleting an account keeps the balance of the accounts it had transfers with', async () => {
  const savings = await db.createAccount({ name: 'Savings', type: 'savings', currency: 'EUR', initial_balance_cents: 500 });
  await db.createTransaction({ ...base, kind: 'transfer', to_account_id: savings.id, amount_cents: 30000 });
  await db.createTransaction({ ...base, kind: 'transfer', account_id: savings.id, to_account_id: 1, amount_cents: 4000 });
  const before = await balance(1);
  assert.equal(before, 96500 - 30000 + 4000);
  assert.equal(await balance(savings.id), 500 + 30000 - 4000);
  assert.equal((await db.transactions({ account_id: savings.id })).length, 2);
  await db.deleteAccount(savings.id);
  assert.equal(await balance(1), before);
  assert.equal(stored().transactions.some((t) => t.kind === 'transfer'), false);
});

test('bad transactions are refused', async () => {
  await assert.rejects(db.createTransaction({ ...base, kind: 'transfer', to_account_id: 1 }), /different/);
  await assert.rejects(db.createTransaction({ ...base, category_id: 2 }), /is for income/);
  await assert.rejects(db.createTransaction({ ...base, amount_cents: 0 }), /greater than 0/);
});

test('search ignores accents and case, and finds amounts and categories', async () => {
  const ids = async (search) => (await db.transactions({ search })).map((t) => t.id);
  assert.deepEqual(await ids('cafe SOL'), [1]);
  assert.deepEqual(await ids('25,00 groc'), [1]);
  assert.deepEqual(await ids('nothing like this'), []);
});

test('repeating: past dates are filled in, edits only affect the future', async () => {
  const start = shiftDay(todayISO(), -14);
  await db.createTransaction({ ...base, date: start, description: 'Weekly class' }, 'week');
  assert.equal((await db.transactions({ search: 'weekly class' })).length, 3);
  const [rule] = await db.recurring();
  assert.equal(rule.next_date, shiftDay(todayISO(), 7));
  await db.updateRecurring(rule.id, { ...rule, amount_cents: 2000 });
  assert.equal((await db.recurringOne(rule.id)).start_date, start);
  assert.deepEqual((await db.transactions({ search: 'weekly class' })).map((t) => t.amount_cents), [1000, 1000, 1000]);
  await db.updateRecurring(rule.id, { ...rule, every: 'month' });
  assert.equal((await db.recurringOne(rule.id)).start_date, rule.next_date);
  await db.addDueTransactions();
  assert.equal((await db.transactions({ search: 'weekly class' })).length, 3);
  await db.deleteRecurring(rule.id);
  assert.equal((await db.transactions({ search: 'weekly class' })).length, 3);
});

test('categories: names are unique per kind, and deleting one keeps its transactions', async () => {
  await assert.rejects(db.createCategory({ name: ' groceries ', kind: 'expense', color: '#22c55e', icon: 'cart' }), /already/);
  const pets = await db.createCategory({ name: 'Pets', kind: 'expense', color: '#22c55e', icon: 'paw' });
  const tx = await db.createTransaction({ ...base, category_id: pets.id });
  await db.setBudget({ category_id: pets.id, month: '2026-12', limit_cents: 5000 });
  assert.equal((await db.category(pets.id)).uses, 1);
  await db.deleteCategory(pets.id);
  assert.equal((await db.transaction(tx.id)).category_id, null);
  assert.equal((await db.budgets('2026-12')).length, 0);
});

test('screens are told about every change; restore replaces everything; erase clears both versions', async () => {
  let calls = 0;
  const stop = subscribe(() => calls++);
  const copy = structuredClone(await db.exportAll());
  await db.eraseAll();
  assert.equal(calls, 1);
  assert.equal((await db.stats()).transactions, 0);
  assert.equal((await db.stats()).categories, 14);
  assert.equal(saved.has('finance.v1'), false);
  await db.importAll(copy);
  assert.deepEqual(stored(), copy);
  stop();
  await db.addDueTransactions();
  assert.equal(calls, 2);
});
