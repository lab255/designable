import { DAY, HOUR, NOW } from './seed';

const LOCALE = 'en-GB';
const date = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', ...options });
const short = date({ day: 'numeric', month: 'short' });
const medium = date({ day: 'numeric', month: 'short', year: 'numeric' });
const full = date({ weekday: 'long', day: 'numeric', month: 'long' });
const time = date({ hour: '2-digit', minute: '2-digit' });
const euros = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'EUR' });
const wholeEuros = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const shortEuros = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'EUR', notation: 'compact', maximumSignificantDigits: 3 });
const change = new Intl.NumberFormat(LOCALE, { signDisplay: 'exceptZero', minimumFractionDigits: 1, maximumFractionDigits: 1 });
const plain = new Intl.NumberFormat(LOCALE);
const decimals = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const money = (n: number) => euros.format(n);
export const moneyWhole = (n: number) => wholeEuros.format(n);
/** For a column whose header already carries the unit. */
export const amount = (n: number) => decimals.format(n);
export const number = (n: number) => plain.format(n);
/** For a figure that must fit beside another on a phone: €1.33M. */
export const moneyShort = (n: number) => shortEuros.format(n);
/** A change, with a true minus sign and no sign on zero. */
export const signed = (n: number) => change.format(n).replace('-', '−');
export const percent = (n: number) => `${plain.format(n)}%`;
export const shortDate = (at: number) => short.format(at);
export const mediumDate = (at: number) => medium.format(at);
export const longDate = (at: number) => full.format(at);
export const clock = (at: number) => time.format(at);
export const dateTime = (at: number) => `${new Date(at).getUTCFullYear() === new Date(NOW).getUTCFullYear() ? short.format(at) : medium.format(at)}, ${time.format(at)}`;

/** "4 min ago", "Yesterday", "3 Nov": as precise as it is useful. */
export function ago(at: number): string {
  if (!at) return 'Never';
  const past = NOW - at;
  if (past < 60_000) return 'Just now';
  if (past < HOUR) return `${Math.round(past / 60_000)} min ago`;
  if (past < 12 * HOUR) return `${Math.round(past / HOUR)} h ago`;
  if (past < 2 * DAY && new Date(at).getUTCDate() === new Date(NOW - DAY).getUTCDate()) return 'Yesterday';
  if (past < DAY) return `Today, ${time.format(at)}`;
  return new Date(at).getUTCFullYear() === new Date(NOW).getUTCFullYear() ? short.format(at) : medium.format(at);
}

export const plural = (n: number, one: string, many = `${one}s`) => `${number(n)} ${n === 1 ? one : many}`;
