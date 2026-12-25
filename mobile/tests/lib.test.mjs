import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fromBackup, toBackup, toCsv } from '@/lib/backup';
import { centsToInput, formatMoney, isValidISODate, parseAmountToCents, shiftDay, shiftMonth } from '@/lib/format';
import { accountBalances, monthTotals, netCents, spendingByCategory } from '@/lib/money';
import { addDue, nextAfter, occurrence } from '@/lib/recurring';

const nb = '\u00a0';

test('amounts are read in Spanish and English styles', () => {
  const cases = {
    '12,50': 1250, '12.50': 1250, '12,5': 1250, '12': 1200, '12,': 1200, ',50': 50, '0,07': 7,
    '1.234,50': 123450, '1,234.50': 123450, '1.500': 150000, '1,500': 150000, '1.234.567': 123456700,
    '1.234.567,89': 123456789, '1850,00 €': 185000, ' 1 850 ': 185000, '-12,30': -1230, '−12,30': -1230, '1.10': 110, '4,35': 435,
  };
  for (const [text, cents] of Object.entries(cases)) assert.equal(parseAmountToCents(text), cents, text);
});

test('text that is not a clear amount is refused', () => {
  for (const text of ['', ' ', '€', '-', ',', '.', 'abc', '12a', '1,2,3', '1.23.456', '12,345,6', '0.500', '1.234.50', '1,2345', '12-3', '1e5', '99999999999999999999']) {
    assert.equal(parseAmountToCents(text), null, JSON.stringify(text));
  }
});

test('money is shown the Spanish way and survives a round trip', () => {
  assert.equal(formatMoney(185000), `1.850,00${nb}€`);
  assert.equal(formatMoney(5), `0,05${nb}€`);
  assert.equal(formatMoney(-123456789), `−1.234.567,89${nb}€`);
  assert.equal(formatMoney(100, 'EUR', { signed: true }), `+1,00${nb}€`);
  assert.equal(formatMoney(0, 'EUR', { signed: true }), `0,00${nb}€`);
  for (const cents of [0, 1, 99, 100, 101, 435, 1999, 150000, -5, -250099, 100_000_000_000]) {
    assert.equal(parseAmountToCents(centsToInput(cents)), cents);
    assert.equal(parseAmountToCents(formatMoney(cents)), cents);
  }
});

test('dates', () => {
  assert.equal(isValidISODate('2028-02-29'), true);
  assert.equal(isValidISODate('2026-02-29'), false);
  assert.equal(shiftDay('2026-03-01', -1), '2026-02-28');
  assert.equal(shiftDay('2026-12-31', 1), '2027-01-01');
  assert.equal(shiftMonth('2026-01', -1), '2025-12');
});

test('a monthly series on the 31st uses the last day of short months and then returns to the 31st', () => {
  assert.deepEqual([0, 1, 2, 3].map((n) => occurrence('2027-01-31', 'month', n)), ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30']);
  assert.equal(occurrence('2028-02-29', 'year', 1), '2029-02-28');
  assert.equal(occurrence('2028-02-29', 'year', 4), '2032-02-29');
  assert.equal(occurrence('2026-12-28', 'week', 1), '2027-01-04');
  assert.equal(nextAfter('2027-01-31', 'month', '2027-02-28'), '2027-03-31');
});

const accounts = [
  { id: 1, name: 'Bank', type: 'checking', currency: 'EUR', initial_balance_cents: 100000 },
  { id: 2, name: 'Savings', type: 'savings', currency: 'EUR', initial_balance_cents: 0 },
];
const tx = (id, kind, amount_cents, date, extra = {}) => ({ id, kind, amount_cents, date, account_id: 1, to_account_id: null, category_id: null, description: '', ...extra });

test('transfers move balances but are neither income nor spending', () => {
  const txs = [tx(1, 'income', 200000, '2026-12-01'), tx(2, 'expense', 5000, '2026-12-31', { category_id: 1 }), tx(3, 'transfer', 30000, '2026-12-10', { to_account_id: 2 }), tx(4, 'expense', 700, '2027-01-01')];
  assert.deepEqual(monthTotals(txs, '2026-12'), { income: 200000, expense: 5000 });
  assert.deepEqual([...spendingByCategory(txs, '2026-12')], [[1, 5000]]);
  assert.deepEqual([...accountBalances(accounts, txs)], [[1, 100000 + 200000 - 5000 - 30000 - 700], [2, 30000]]);
  assert.equal(netCents(txs), 194300);
  assert.equal(netCents(txs, 2), 30000);
  assert.equal(netCents([txs[2]], 1), -30000);
});

test('due repeating transactions are added once, for every date missed', () => {
  const rule = { id: 1, kind: 'expense', account_id: 1, to_account_id: null, category_id: null, amount_cents: 999, description: 'Music', every: 'month', start_date: '2026-10-31', next_date: '2026-10-31' };
  const s = { accounts, categories: [], transactions: [tx(7, 'income', 1, '2026-01-01')], budgets: [], recurring: [rule] };
  const patch = addDue(s, '2026-12-31');
  assert.deepEqual(patch.transactions.slice(1).map((t) => [t.id, t.date]), [[8, '2026-10-31'], [9, '2026-11-30'], [10, '2026-12-31']]);
  assert.equal(patch.recurring[0].next_date, '2027-01-31');
  assert.equal(addDue({ ...s, ...patch }, '2026-12-31'), null);
});

const full = () => ({
  accounts,
  categories: [{ id: 1, name: 'Food', kind: 'expense', color: '#22c55e', icon: 'cart' }],
  transactions: [tx(1, 'expense', 1250, '2026-12-01', { category_id: 1, description: '=1+1; "x"' }), tx(2, 'transfer', 500, '2026-12-02', { to_account_id: 2 })],
  budgets: [{ id: 1, category_id: 1, month: '2026-12', limit_cents: 20000 }],
  recurring: [{ id: 1, kind: 'expense', account_id: 1, to_account_id: null, category_id: 1, amount_cents: 999, description: 'Music', every: 'month', start_date: '2026-12-05', next_date: '2027-01-05' }],
});

test('a backup restores exactly what was saved', () => {
  assert.deepEqual(fromBackup(toBackup(full())).data, full());
});

test('a damaged or foreign file is refused, and says why', () => {
  const broken = (change) => {
    const s = structuredClone(full());
    change(s);
    return () => fromBackup(toBackup(s));
  };
  assert.throws(() => fromBackup('hello'), /not a Finance backup/);
  assert.throws(() => fromBackup('null'), /not a Finance backup/);
  assert.throws(() => fromBackup('{"app":"other","data":{}}'), /not a Finance backup/);
  assert.throws(() => fromBackup(JSON.stringify({ app: 'finance-app', version: 3, data: full() })), /newer version/);
  assert.throws(broken((s) => delete s.accounts), /expected format/);
  assert.throws(broken((s) => (s.transactions[0].amount_cents = 12.5)), /Transaction 1 .*Amount/);
  assert.throws(broken((s) => (s.transactions[0].amount_cents = -5)), /Transaction 1/);
  assert.throws(broken((s) => (s.transactions[1].id = 1)), /Transaction 2 .*repeated/);
  assert.throws(broken((s) => (s.transactions[0].account_id = 9)), /Account does not exist/);
  assert.throws(broken((s) => (s.transactions[0].kind = 'income')), /is for expense/);
  assert.throws(broken((s) => (s.transactions[1].to_account_id = 1)), /two different/);
  assert.throws(broken((s) => (s.transactions[0].date = '2026-02-30')), /date/);
  assert.throws(broken((s) => (s.transactions[0] = null)), /Transaction 1/);
  assert.throws(broken((s) => delete s.transactions[0].description), /missing or wrong/);
  assert.throws(broken((s) => delete s.categories[0].icon), /Category 1/);
  assert.throws(broken((s) => s.budgets.push({ ...s.budgets[0], id: 2 })), /already has a budget/);
  assert.throws(broken((s) => (s.recurring[0].every = 'day')), /Repeating transaction 1/);
});

test('the spreadsheet file quotes text and never contains a live formula', () => {
  const lines = toCsv(full()).split('\r\n');
  assert.equal(lines[0], '\uFEFFDate;Kind;Amount;Currency;Description;Category;Account;To account');
  assert.equal(lines[1], `2026-12-01;expense;-12,50;EUR;"'=1+1; ""x""";Food;Bank;`);
  assert.equal(lines[2], '2026-12-02;transfer;5,00;EUR;;;Bank;Savings');
});
