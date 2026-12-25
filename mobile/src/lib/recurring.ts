/** Date arithmetic for repeating transactions, and turning the ones that are due into real transactions. Pure functions. */

import type { Every, Store, Transaction } from '@/lib/types';

const pad = (n: number) => String(n).padStart(2, '0');

/** The nth date of a series (0 = the start). Months without that day use their last day. */
export function occurrence(start: string, every: Every, n: number): string {
  const [y, m, d] = start.split('-').map(Number);
  if (every === 'week') return new Date(Date.UTC(y, m - 1, d + 7 * n)).toISOString().slice(0, 10);
  const months = y * 12 + (m - 1) + (every === 'month' ? n : 12 * n);
  const year = Math.floor(months / 12);
  const month = months % 12;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return `${year}-${pad(month + 1)}-${pad(Math.min(d, lastDay))}`;
}

/** The first date of the series that is later than `after`. */
export function nextAfter(start: string, every: Every, after: string): string {
  let n = 0;
  while (occurrence(start, every, n) <= after) n++;
  return occurrence(start, every, n);
}

/** What changes when every repeating transaction due by `today` is added, or null if none is due. */
export function addDue(s: Store, today: string): Pick<Store, 'transactions' | 'recurring'> | null {
  let id = s.transactions.reduce((max, t) => Math.max(max, t.id), 0);
  const added: Transaction[] = [];
  const recurring = s.recurring.map((r) => {
    let next = r.next_date;
    while (next <= today) {
      added.push({
        id: ++id,
        account_id: r.account_id,
        to_account_id: r.to_account_id,
        category_id: r.category_id,
        kind: r.kind,
        amount_cents: r.amount_cents,
        date: next,
        description: r.description,
      });
      next = nextAfter(r.start_date, r.every, next);
    }
    return next === r.next_date ? r : { ...r, next_date: next };
  });
  return added.length ? { transactions: [...s.transactions, ...added], recurring } : null;
}
