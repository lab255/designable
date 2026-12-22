import {
  CalendarDate, createCalendar, DateFormatter, endOfMonth, getLocalTimeZone, GregorianCalendar,
  startOfWeek, Time, toCalendar, today, type DateValue,
} from '@internationalized/date';
import { enMessages, type MessageCatalogue, type Strings } from '../messages/catalogue';

export interface ParseDateOptions {
  locale: string;
  /** What "tomorrow" is counted from. Defaults to today in `timeZone`. */
  today?: CalendarDate;
  /** Defaults to the zone of the device. */
  timeZone?: string;
  /** With `maxValue`, settles which year is meant when none is typed. */
  minValue?: DateValue | null;
  maxValue?: DateValue | null;
  /** Read a time of day as well: "Friday 14:30", "tomorrow 9am". */
  withTime?: boolean;
  /** What "today", "next" and the rest are called. The English ones are understood as well. */
  words?: Strings<'typedDate'>;
}

export type ParsedDate =
  | { kind: 'date'; date: CalendarDate; time?: Time }
  /** It reads as a date, but there is no such day: 31 February. */
  | { kind: 'no-such-day'; date: CalendarDate; days: number }
  | { kind: 'unreadable' };

const gregorian = new GregorianCalendar();
const UNREADABLE: ParsedDate = { kind: 'unreadable' };

/** Lower case, no accents, no full stops, ASCII digits, single spaces. */
function plain(text: string, digits: string[]): string {
  let out = text.normalize('NFKC').toLocaleLowerCase();
  digits.forEach((digit, value) => { if (digit !== String(value)) out = out.replaceAll(digit, String(value)); });
  return out
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[‎‏؜.,]/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

type Vocabulary = { [word in keyof MessageCatalogue['typedDate']]: string[] };

function vocabularyOf(words: MessageCatalogue['typedDate']): Vocabulary {
  return Object.fromEntries(Object.entries(words).map(([key, spellings]) => [key, spellings.split(',').map((one) => plain(one, [])).filter(Boolean)])) as Vocabulary;
}

/** The text without a word at its start or its end, or `undefined` when it has none of them there. */
function without(text: string, words: string[]): string | undefined {
  for (const word of words) {
    if (text.startsWith(`${word} `)) return text.slice(word.length + 1);
    if (text.endsWith(` ${word}`)) return text.slice(0, -word.length - 1);
  }
  return undefined;
}

/** A pattern for any of some words, the longest first. */
const oneOf = (words: string[]) =>
  (words.length === 0 ? '(?!)' : [...words].sort((a, b) => b.length - a.length).map((word) => word.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&')).join('|'));

const UNITS = ['day', 'week', 'month', 'year'] as const;

interface Words {
  digits: string[];
  order: ('day' | 'month' | 'year')[];
  months: [name: string, month: number][];
  weekdays: [name: string, day: number][];
  /** "tomorrow", "in 3 days", "last month": what the locale says for each offset. */
  relative: Map<string, { [unit: string]: number }>;
  /** What the locale writes between the parts of a date: the "de" of "3 de marzo". */
  joining: string[];
  calendar: ReturnType<typeof createCalendar>;
}

const cache = new Map<string, Words>();

function wordsOf(locale: string): Words {
  const known = cache.get(locale);
  if (known) return known;
  const options = new DateFormatter(locale).resolvedOptions();
  const calendar = createCalendar(options.calendar as Parameters<typeof createCalendar>[0]);
  const digitFormat = new Intl.NumberFormat(locale, { useGrouping: false, numberingSystem: options.numberingSystem });
  const digits = Array.from({ length: 10 }, (_, digit) => digitFormat.format(digit));
  const clean = (text: string) => plain(text, digits);

  // A year with the usual number of months; noon, so no zone can move the day.
  const base = toCalendar(new CalendarDate(2026, 6, 15), calendar);
  const months: Words['months'] = [];
  for (let month = 1; month <= calendar.getMonthsInYear(base); month++) {
    const at = base.set({ month, day: 15 }).toDate('UTC');
    // Some languages spell a month differently next to a day.
    for (const style of ['long', 'short'] as const) {
      for (const parts of [{ month: style }, { month: style, day: 'numeric' }] as const) {
        const part = new DateFormatter(locale, { ...parts, timeZone: 'UTC' }).formatToParts(at).find(({ type }) => type === 'month');
        const name = part && clean(part.value);
        if (name && !/^\d+$/.test(name) && !months.some(([one, value]) => one === name && value === month)) months.push([name, month]);
      }
    }
  }
  const weekdays: Words['weekdays'] = [];
  for (let day = 0; day < 7; day++) {
    // 4 January 2026 was a Sunday.
    const at = new Date(Date.UTC(2026, 0, 4 + day, 12));
    for (const weekday of ['long', 'short'] as const) weekdays.push([clean(new DateFormatter(locale, { weekday, timeZone: 'UTC' }).format(at)), day]);
  }
  const relative: Words['relative'] = new Map();
  const said = [new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }), new Intl.RelativeTimeFormat(locale)];
  for (const [unit, most] of [['year', 10], ['month', 24], ['week', 52], ['day', 100]] as const) {
    for (let count = -most; count <= most; count++) for (const format of said) relative.set(clean(format.format(count, unit)), { [`${unit}s`]: count });
  }
  const order = new DateFormatter(locale, { day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(new Date(0))
    .map(({ type }) => (type === 'relatedYear' as string ? 'year' : type))
    .filter((type): type is Words['order'][number] => type === 'day' || type === 'month' || type === 'year');
  const joining = new DateFormatter(locale, { dateStyle: 'long' }).formatToParts(new Date(0))
    .flatMap(({ type, value }) => (type === 'literal' ? clean(value).split(/[^\p{L}]+/u).filter(Boolean) : []));
  const words = { digits, order, months, weekdays, relative, joining, calendar };
  cache.set(locale, words);
  return words;
}

/** The entry a typed word means: the whole name, or a start of it that fits nothing else. */
function lookUp(word: string, names: [string, number][]): number | undefined {
  const whole = names.find(([name]) => name === word);
  if (whole) return whole[1];
  if (word.length < 2) return undefined;
  const found = new Set(names.filter(([name]) => name.startsWith(word)).map(([, value]) => value));
  return found.size === 1 ? [...found][0] : undefined;
}

function takeTime(text: string, { at, am, pm }: Vocabulary): { rest: string; time?: Time; bad?: boolean } {
  const match = new RegExp(`(?:^|\\s)(?:(?:${oneOf(at)})\\s+)?(\\d{1,2})(?::(\\d{2})(?::(\\d{2}))?)?\\s*(${oneOf([...am, ...pm])})?$`, 'u').exec(text);
  if (!match || (match[2] === undefined && match[4] === undefined)) return { rest: text };
  let hour = Number(match[1]);
  const half = match[4];
  if (half && (hour < 1 || hour > 12)) return { rest: text, bad: true };
  if (half) hour = (hour % 12) + (pm.includes(half) ? 12 : 0);
  const minute = Number(match[2] ?? 0);
  const second = Number(match[3] ?? 0);
  if (hour > 23 || minute > 59 || second > 59) return { rest: text, bad: true };
  return { rest: text.slice(0, match.index).trim(), time: new Time(hour, minute, second) };
}

/**
 * Reads a date the way people write one: "12/3", "3 Mar", "tomorrow",
 * "next fri", "in 2 weeks", "+3d", "2026-03-12". Names of months and days,
 * number order, numerals and calendar follow the locale. The other words are
 * the `typedDate` messages: pass a translation as `words`. The English ones
 * always work as well.
 *
 * Without a year, it takes this year's date, or the one inside `minValue`
 * and `maxValue` when only that fits. "Fri" is the next one from today;
 * "next fri" is Friday of next week.
 *
 * It never guesses silently: show people the result before you use it.
 */
export function parseDateText(text: string, options: ParseDateOptions): ParsedDate {
  const result = options.words ? read(text, options, vocabularyOf({ ...enMessages.typedDate, ...options.words })) : UNREADABLE;
  return result.kind === 'unreadable' ? read(text, options, english ??= vocabularyOf(enMessages.typedDate)) : result;
}

let english: Vocabulary | undefined;

function read(text: string, options: ParseDateOptions, vocabulary: Vocabulary): ParsedDate {
  const { locale, minValue, maxValue, withTime } = options;
  const words = wordsOf(locale);
  const now = options.today ?? today(options.timeZone ?? getLocalTimeZone());
  let input = plain(text, words.digits).replace(new RegExp(`(\\d)(?:${oneOf(vocabulary.ordinals)})(?!\\p{L})`, 'gu'), '$1');
  if (!input) return UNREADABLE;

  let time: Time | undefined;
  if (withTime) {
    // ISO joins the two with a T.
    const taken = takeTime(input.replace(/^(\d{4}-\d{2}-\d{2})t/, '$1 '), vocabulary);
    if (taken.bad) return UNREADABLE;
    ({ rest: input, time } = taken);
  }
  const done = (date: CalendarDate): ParsedDate => ({ kind: 'date', date: toCalendar(date, gregorian), time });

  // Days counted from today ------------------------------------------------
  // A time alone is a time today.
  if (!input || vocabulary.today.includes(input)) return done(now);
  if (vocabulary.tomorrow.includes(input)) return done(now.add({ days: 1 }));
  if (vocabulary.yesterday.includes(input)) return done(now.subtract({ days: 1 }));
  const unitOf = (word: string) => UNITS.find((unit) => vocabulary[unit].includes(word));
  const ahead = without(input, vocabulary.ahead);
  const back = without(input, vocabulary.back);
  const counted = /^([+-]?)\s*(\d{1,3})\s*(\D+)$/.exec(ahead ?? back ?? input);
  const counts = counted && unitOf(counted[3]!);
  if (counts) return done(now.add({ [`${counts}s`]: Number(counted[2]) * (back !== undefined || counted[1] === '-' ? -1 : 1) }));
  // "next week", "this fri".
  const which = (['next', 'last', 'this'] as const).find((word) => without(input, vocabulary[word]) !== undefined);
  const named = which && without(input, vocabulary[which])!;
  const span = named && unitOf(named);
  if (span) return done(now.add({ [`${span}s`]: { next: 1, last: -1, this: 0 }[which] }));
  // The locale has phrases of its own, such as "übermorgen".
  const spoken = words.relative.get(input);
  if (spoken) return done(now.add(spoken));

  // Numbers alone ------------------------------------------------------------
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(input);
  if (iso) return check(gregorian, Number(iso[1]), Number(iso[2]), Number(iso[3]), done);

  const here = toCalendar(now, words.calendar);
  const compact = /^(\d{6}|\d{8})$/.exec(input);
  let numbers: number[];
  let lengths: number[];
  const names = input.split(/[^\p{L}]+/u).filter(Boolean);
  if (compact) {
    let at = 0;
    const pieces = words.order.map((part) => {
      const length = part === 'year' ? input.length - 4 : 2;
      return input.slice(at, (at += length));
    });
    numbers = pieces.map(Number);
    lengths = pieces.map((piece) => piece.length);
  } else {
    const pieces = input.match(/\d+/g) ?? [];
    numbers = pieces.map(Number);
    lengths = pieces.map((piece) => piece.length);
  }
  if (numbers.length > 3 || lengths.some((length) => length > 4)) return UNREADABLE;

  const fullYear = (year: number, length: number) => {
    if (length > 2) return year;
    // Two digits: within 80 years back and 20 ahead.
    const century = Math.floor(here.year / 100) * 100;
    const guess = century + year;
    return guess > here.year + 20 ? guess - 100 : guess <= here.year - 80 ? guess + 100 : guess;
  };
  /** The year that puts a day inside the limits, nearest first. */
  const likelyYear = (month: number, day: number) => {
    for (const year of [here.year, here.year + 1, here.year - 1]) {
      if (day > words.calendar.getDaysInMonth(new CalendarDate(words.calendar, year, month, 1))) continue;
      const date = new CalendarDate(words.calendar, year, month, day);
      if ((!minValue || date.compare(minValue) >= 0) && (!maxValue || date.compare(maxValue) <= 0)) return year;
    }
    return here.year;
  };

  // Names ----------------------------------------------------------------------
  const english = wordsOf('en');
  const monthOf = (word: string) => lookUp(word, words.months) ?? (words.calendar.identifier === 'gregory' ? lookUp(word, english.months) : undefined);
  const dayOf = (word: string) => lookUp(word, words.weekdays) ?? lookUp(word, english.weekdays);

  if (numbers.length === 0) {
    // "fri", "this fri", "next fri", "last fri".
    const name = named ?? names[0]!;
    if (!named && names.length !== 1) return UNREADABLE;
    const weekday = dayOf(name);
    if (weekday !== undefined) {
      const away = (weekday - now.toDate('UTC').getUTCDay() + 7) % 7;
      if (which === 'last') return done(now.subtract({ days: 7 - away }));
      if (which !== 'next') return done(now.add({ days: away }));
      const week = startOfWeek(now, locale).add({ weeks: 1 });
      return done(week.add({ days: (weekday - week.toDate('UTC').getUTCDay() + 7) % 7 }));
    }
    const month = which ? undefined : monthOf(name);
    return month === undefined ? UNREADABLE : done(new CalendarDate(words.calendar, likelyYear(month, 1), month, 1));
  }

  // A joining word can look like the start of a month: the "de" of "3 de marzo".
  const isJoining = (word: string) => vocabulary.joining.includes(word) || words.joining.includes(word);
  const months = names.map((word) => (isJoining(word) ? undefined : monthOf(word)));
  const spelled = months.find((month) => month !== undefined);
  if (spelled !== undefined) {
    // Anything else spelled out has to be a weekday or a joining word, or we would be ignoring what they wrote.
    if (!names.every((word, index) => months[index] !== undefined || dayOf(word) !== undefined || isJoining(word))) return UNREADABLE;
    if (numbers.length === 1 && (lengths[0] === 4 || numbers[0]! > 31)) return done(new CalendarDate(words.calendar, fullYear(numbers[0]!, lengths[0]!), spelled, 1));
    if (numbers.length > 2) return UNREADABLE;
    const yearFirst = numbers.length === 2 && (lengths[0] === 4 || numbers[0]! > 31);
    const day = numbers[yearFirst ? 1 : 0]!;
    const year = numbers.length === 2 ? fullYear(numbers[yearFirst ? 0 : 1]!, lengths[yearFirst ? 0 : 1]!) : likelyYear(spelled, day);
    return check(words.calendar, year, spelled, day, done);
  }
  // Letters between numbers are fine where the language writes them: 3月18日.
  if (names.some((word) => dayOf(word) === undefined && !/^[年月日년월일号]+$/u.test(word))) return UNREADABLE;

  if (numbers.length === 1) {
    return lengths[0]! > 2 ? UNREADABLE : check(words.calendar, here.year, here.month, numbers[0]!, done);
  }
  const order = numbers.length === 2 ? words.order.filter((part) => part !== 'year') : lengths[0] === 4 ? (['year', 'month', 'day'] as const) : words.order;
  const get = (part: 'day' | 'month' | 'year') => numbers[(order as readonly string[]).indexOf(part)]!;
  let [day, month] = [get('day'), get('month')];
  // 12/25 can only be one day, whichever way round the country writes it.
  if (month > words.calendar.getMonthsInYear(here) && day <= 12) [day, month] = [month, day];
  if (month < 1 || month > words.calendar.getMonthsInYear(here)) return UNREADABLE;
  const year = numbers.length === 3 ? fullYear(get('year'), lengths[(order as readonly string[]).indexOf('year')]!) : likelyYear(month, day);
  return check(words.calendar, year, month, day, done);
}

function check(calendar: Words['calendar'], year: number, month: number, day: number, done: (date: CalendarDate) => ParsedDate): ParsedDate {
  if (year < 1 || month < 1 || month > calendar.getMonthsInYear(new CalendarDate(calendar, year, 1, 1))) return UNREADABLE;
  const first = new CalendarDate(calendar, year, month, 1);
  const days = endOfMonth(first).day;
  if (day < 1 || day > 31) return UNREADABLE;
  return day > days ? { kind: 'no-such-day', date: first, days } : done(first.set({ day }));
}
