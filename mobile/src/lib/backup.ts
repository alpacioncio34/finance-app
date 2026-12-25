/** Turning the stored data into files and back. Pure text in and out; files.ts does the saving and picking. */

import { centsToInput, todayISO } from '@/lib/format';
import { parseStore } from '@/lib/rules';
import type { Store } from '@/lib/types';

const APP = 'finance-app';

export function backupFileName(): string {
  return `finance-backup-${todayISO()}.json`;
}

export function toBackup(data: Store): string {
  return JSON.stringify({ app: APP, version: 2, exported_at: new Date().toISOString(), data }, null, 1);
}

/** Reads and fully checks a backup file. Throws with a message for the user if anything in it is wrong. */
export function fromBackup(text: string): { data: Store; exportedAt: string | null } {
  let file: unknown;
  try {
    file = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('This file is not a Finance backup.');
  }
  const f = file as { app?: unknown; version?: unknown; exported_at?: unknown; data?: unknown } | null;
  if (!f || f.app !== APP || !f.data) throw new Error('This file is not a Finance backup.');
  if (typeof f.version !== 'number' || f.version > 2) throw new Error('This backup comes from a newer version of the app. Update the app first.');
  return { data: parseStore(f.data), exportedAt: typeof f.exported_at === 'string' ? f.exported_at : null };
}

function csvCell(value: string): string {
  // A spreadsheet would run text starting with one of these as a formula
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[";\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** All transactions, oldest first, for a spreadsheet. Semicolons and decimal commas, as Excel expects in Spain. */
export function toCsv(s: Store): string {
  const accounts = new Map(s.accounts.map((a) => [a.id, a]));
  const categories = new Map(s.categories.map((c) => [c.id, c.name]));
  const rows = [...s.transactions]
    .sort((a, b) => (a.date === b.date ? a.id - b.id : a.date < b.date ? -1 : 1))
    .map((t) => {
      const amount = centsToInput(t.kind === 'expense' ? -t.amount_cents : t.amount_cents);
      const text = [t.description, categories.get(t.category_id ?? 0) ?? '', accounts.get(t.account_id)?.name ?? '', accounts.get(t.to_account_id ?? 0)?.name ?? ''];
      return [t.date, t.kind, amount, accounts.get(t.account_id)?.currency ?? 'EUR', ...text.map(csvCell)].join(';');
    });
  // The leading mark tells Excel the file is UTF-8
  return `\uFEFF${['Date;Kind;Amount;Currency;Description;Category;Account;To account', ...rows].join('\r\n')}\r\n`;
}
