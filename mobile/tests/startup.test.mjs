import assert from 'node:assert/strict';
import { test } from 'node:test';

import { db, initDb } from '@/lib/db';

import { control, saved } from './storage.mjs';

test('the app opens even if a due repeating transaction cannot be saved, and adds it later', async () => {
  saved.set(
    'finance.v2',
    JSON.stringify({
      accounts: [{ id: 1, name: 'Bank', type: 'checking', currency: 'EUR', initial_balance_cents: 0 }],
      categories: [],
      transactions: [],
      budgets: [],
      recurring: [{ id: 1, kind: 'expense', account_id: 1, to_account_id: null, category_id: null, amount_cents: 999, description: 'Music', every: 'year', start_date: '2026-01-05', next_date: '2026-01-05' }],
    }),
  );
  control.failNext = true;
  await initDb();
  assert.equal((await db.transactions()).length, 0);
  await db.addDueTransactions();
  assert.equal((await db.transactions({ month: '2026-01' })).length, 1);
});
