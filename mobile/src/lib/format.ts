const pad = (n: number) => String(n).padStart(2, '0');

const SYMBOLS: Record<string, string> = { EUR: '€', USD: '$', GBP: '£' };

/**
 * 185000 -> "1.850,00 €". Written by hand rather than with Intl, whose output differs between phones and browsers,
 * and so that cents never pass through a decimal number.
 */
export function formatMoney(cents: number, currency = 'EUR', opts: { signed?: boolean } = {}): string {
  const abs = Math.abs(cents);
  const whole = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+$)/g, '.');
  const text = `${whole},${pad(abs % 100)}\u00a0${SYMBOLS[currency] ?? currency}`;
  if (cents < 0) return `−${text}`;
  return opts.signed && cents > 0 ? `+${text}` : text;
}

/**
 * What the user typed -> cents, or null if it isn't an amount. Accepts Spanish and English styles:
 * "12,50" | "12.5" | "1.234,50" | "1,234.50" | "1.500" (one thousand five hundred, as money never has three decimals).
 */
export function parseAmountToCents(input: string): number | null {
  const s = input.replace(/[\s€]/g, '').replace('−', '-');
  const match = /^(-?)([\d.,]+)$/.exec(s);
  if (!match || !/\d/.test(s)) return null;
  const body = match[2];

  const last = Math.max(body.lastIndexOf(','), body.lastIndexOf('.'));
  const separators = body.replace(/\d/g, '');
  // The last separator marks the decimals, unless it is the only kind used and every group after it has three digits
  const onlyKind = new Set(separators).size === 1;
  const grouped = onlyKind && /^[1-9]\d{0,2}([.,]\d{3})+$/.test(body);
  const whole = last === -1 || grouped ? body : body.slice(0, last);
  const decimals = last === -1 || grouped ? '' : body.slice(last + 1);

  if (decimals.length > 2) return null;
  const wholeOk = /^\d*$/.test(whole) || /^\d{1,3}(\.\d{3})+$/.test(whole) || /^\d{1,3}(,\d{3})+$/.test(whole);
  // "1.234.50" uses the same mark for thousands and decimals: more likely a typo than an amount
  if (!wholeOk || (decimals && whole.includes(body[last]))) return null;

  const cents = Number(whole.replace(/[.,]/g, '') || '0') * 100 + Number(decimals.padEnd(2, '0'));
  if (!Number.isSafeInteger(cents)) return null;
  return match[1] && cents ? -cents : cents;
}

/** 1250 -> "12,50", to fill an input. */
export function centsToInput(cents: number): string {
  const abs = Math.abs(cents);
  return `${cents < 0 ? '-' : ''}${Math.floor(abs / 100)},${pad(abs % 100)}`;
}

export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function currentMonth(): string {
  return todayISO().slice(0, 7);
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const idx = y * 12 + (m - 1) + delta;
  return `${Math.floor(idx / 12)}-${pad((idx % 12) + 1)}`;
}

export function monthLabel(month: string, style: 'long' | 'short' = 'long'): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1, 1);
  return style === 'long'
    ? d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
    : d.toLocaleDateString('en-GB', { month: 'short' });
}

/** "Thu, 24 Dec", with the year when it isn't this one. */
export function dayLabel(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(y === new Date().getFullYear() ? {} : { year: 'numeric' }),
  });
}

export function shiftDay(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function isValidISODate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

/** 'YYYY-MM' -> first day and the day after the last one, both as 'YYYY-MM-DD' (end is exclusive). */
export function monthRange(month: string): { start: string; end: string } {
  const [y, m] = month.split('-').map(Number);
  const end = m === 12 ? `${y + 1}-01-01` : `${y}-${pad(m + 1)}-01`;
  return { start: `${month}-01`, end };
}
