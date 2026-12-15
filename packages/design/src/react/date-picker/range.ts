import {
  DateFormatter, endOfMonth, endOfWeek, endOfYear, getLocalTimeZone, parseDate, startOfMonth, startOfWeek, startOfYear,
  toCalendarDate, today, type CalendarDate, type DateValue,
} from '@internationalized/date';
import { enMessages, type Strings } from '../messages/catalogue';

export interface DateRangeValue {
  start: DateValue;
  end: DateValue;
}

export type RangeUnit = 'day' | 'week' | 'month' | 'quarter' | 'year';

/** A run of days up to and including today, or from today on: "Last 7 days", "Next 2 weeks". */
export interface RollingRange {
  type: 'rolling';
  direction: 'last' | 'next';
  count: number;
  unit: RangeUnit;
}

/** A calendar period: "This month" so far, all of "Last quarter", all of "Next year". */
export interface PeriodRange {
  type: 'period';
  period: 'this' | 'last' | 'next';
  unit: RangeUnit;
}

/** A range that moves with the calendar. Plain data: safe to save as JSON. */
export type RelativeRange = RollingRange | PeriodRange;

/** Two fixed dates. */
export interface AbsoluteRange {
  type: 'absolute';
  start: CalendarDate;
  end: CalendarDate;
}

/** What somebody asked for, as they asked for it. Work out the days with `resolveRange`. */
export type DateSelection = RelativeRange | AbsoluteRange;

export const isRelativeRange = (range: DateSelection): range is RelativeRange => range.type !== 'absolute';

export interface ResolveRangeOptions {
  /** Decides which day a week starts on. */
  locale: string;
  /** Whose midnight it is. Defaults to the zone of the device. */
  timeZone?: string;
  /** What to count from. Defaults to today in `timeZone`. */
  today?: CalendarDate;
}

const startOfQuarter = (date: CalendarDate) => startOfMonth(date.set({ month: Math.floor((date.month - 1) / 3) * 3 + 1, day: 1 }));
const STEP = {
  day: (count: number) => ({ days: count }),
  week: (count: number) => ({ weeks: count }),
  month: (count: number) => ({ months: count }),
  quarter: (count: number) => ({ months: count * 3 }),
  year: (count: number) => ({ years: count }),
};

/** The first and last day a selection means on a given day. */
export function resolveRange(range: DateSelection, { locale, timeZone, today: now = today(timeZone ?? getLocalTimeZone()) }: ResolveRangeOptions): { start: CalendarDate; end: CalendarDate } {
  if (range.type === 'absolute') return { start: range.start, end: range.end };
  const step = STEP[range.unit];
  if (range.type === 'rolling') {
    const count = Math.max(1, Math.round(range.count));
    return range.direction === 'last'
      ? { start: now.subtract(step(count)).add({ days: 1 }), end: now }
      : { start: now, end: now.add(step(count)).subtract({ days: 1 }) };
  }
  const day = range.period === 'last' ? now.subtract(step(1)) : range.period === 'next' ? now.add(step(1)) : now;
  const start = { day: () => day, week: () => startOfWeek(day, locale), month: () => startOfMonth(day), quarter: () => startOfQuarter(day), year: () => startOfYear(day) }[range.unit]();
  const end = { day: () => day, week: () => endOfWeek(day, locale), month: () => endOfMonth(day), quarter: () => endOfMonth(startOfQuarter(day).add({ months: 2 })), year: () => endOfYear(day) }[range.unit]();
  return { start, end: range.period === 'this' ? now : end };
}

/** "Last 7 days", "This month", or the two dates of a fixed range. `strings` supplies another language. */
export function describeRange(range: DateSelection, locale: string, strings?: Strings<'dateRange'>): string {
  const m = { ...enMessages.dateRange, ...strings };
  if (range.type === 'absolute') return formatRange(range, locale);
  return range.type === 'rolling'
    ? m.rolling(range.direction, Math.max(1, Math.round(range.count)), range.unit, locale)
    : m.period(range.period, range.unit);
}

/** "9 – 15 Dec 2026", as short as the locale can make it. */
export function formatRange({ start, end }: { start: DateValue; end: DateValue }, locale: string): string {
  const format = new DateFormatter(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  return format.formatRange(toCalendarDate(start).toDate('UTC'), toCalendarDate(end).toDate('UTC'));
}

/** A selection as one short word for a URL or a saved filter: `last-7-day`, `this-month`, `2026-03-01..2026-03-18`. */
export function stringifyRange(range: DateSelection): string {
  if (range.type === 'absolute') return `${toCalendarDate(range.start)}..${toCalendarDate(range.end)}`;
  return range.type === 'rolling' ? `${range.direction}-${range.count}-${range.unit}` : `${range.period}-${range.unit}`;
}

/** Reads what `stringifyRange` wrote. `null` for anything else, so a hand-edited URL cannot break a page. */
export function parseRange(text: string): DateSelection | null {
  const relative = /^(this|last|next)(?:-(\d{1,4}))?-(day|week|month|quarter|year)$/.exec(text);
  if (relative) {
    const [, word, count, unit] = relative as unknown as [string, 'this' | 'last' | 'next', string | undefined, RangeUnit];
    if (count === undefined) return { type: 'period', period: word, unit };
    return word === 'this' || Number(count) < 1 ? null : { type: 'rolling', direction: word, count: Number(count), unit };
  }
  const [start, end] = text.split('..');
  if (!start || !end) return null;
  try {
    const range: AbsoluteRange = { type: 'absolute', start: parseDate(start), end: parseDate(end) };
    return range.start.compare(range.end) <= 0 ? range : null;
  } catch {
    return null;
  }
}
