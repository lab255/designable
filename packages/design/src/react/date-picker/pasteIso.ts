import {
  getLocalTimeZone, parseAbsolute, parseDate, parseDateTime, parseZonedDateTime, Time, toCalendarDate,
  toCalendarDateTime, toTimeZone, toZoned, type CalendarDate, type CalendarDateTime, type DateValue, type ZonedDateTime,
} from '@internationalized/date';

/** What an ISO 8601 string said, before it is fitted to a field. */
export type IsoReading =
  | { kind: 'date'; date: CalendarDate }
  /** A date and time with no offset: a time on whatever clock the field keeps. */
  | { kind: 'local'; dateTime: CalendarDateTime }
  /** A moment: it carried `Z`, an offset or a zone name. */
  | { kind: 'instant'; zoned: ZonedDateTime };

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const LOCAL = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d{1,9})?)?$/;
const OFFSET = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?)(Z|[+-]\d{2}(?::?\d{2})?)$/i;
const NAMED = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,9})?)?([+-]\d{2}:\d{2})?\[[^\]]+\]$/;

/**
 * Reads an ISO 8601 date or date-time, as an API, a database or another app
 * copies it: `2026-03-18`, `2026-03-18T13:30`, `2026-03-18T04:30:00Z`,
 * `2026-03-18T13:30+09:00` or `2026-03-18T13:30[Asia/Tokyo]`. Anything else
 * is `null`, so ordinary pasting carries on.
 */
export function readIso(text: string): IsoReading | null {
  const trimmed = text.trim();
  try {
    if (DATE.test(trimmed)) return { kind: 'date', date: parseDate(trimmed) };
    if (LOCAL.test(trimmed)) return { kind: 'local', dateTime: parseDateTime(trimmed.replace(' ', 'T')) };
    // An offset beside the name is checked against it by the parser; without one the name decides.
    if (NAMED.test(trimmed)) return { kind: 'instant', zoned: parseZonedDateTime(trimmed) };
    const offset = OFFSET.exec(trimmed);
    if (offset) {
      // `+0900` and `+09` are ISO too; the parser wants `+09:00`.
      const [, day, time, zone] = offset;
      const normal = zone!.toUpperCase() === 'Z' ? 'Z' : `${zone!.slice(0, 3)}:${zone!.slice(3).replace(':', '') || '00'}`;
      return { kind: 'instant', zoned: parseAbsolute(`${day}T${time}${normal}`, 'UTC') };
    }
  } catch {
    // Shaped like ISO, but not a real day or time: 2026-02-30.
  }
  return null;
}

export interface FitOptions {
  /** The field takes a time of day as well. */
  hasTime: boolean;
  /** The zone the field's value is in, when its value is a `ZonedDateTime`. */
  timeZone?: string;
  /** What the field holds now: a pasted date keeps its time of day. */
  current?: DateValue | null;
}

/**
 * Fits what was read to a field: a moment moves to the field's zone (or the
 * device's, for a field without one) before its date and time are taken; a
 * date alone keeps the time of day the field already has.
 */
export function fitIso(reading: IsoReading, { hasTime, timeZone, current }: FitOptions): DateValue {
  const zone = timeZone ?? getLocalTimeZone();
  if (reading.kind === 'instant') {
    const there = toTimeZone(reading.zoned, zone);
    if (!hasTime) return toCalendarDate(there);
    return timeZone ? there : toCalendarDateTime(there);
  }
  if (reading.kind === 'date' && !hasTime) return reading.date;
  if (reading.kind === 'local' && !hasTime) return toCalendarDate(reading.dateTime);
  const clock = current && 'hour' in current ? toCalendarDateTime(current) : null;
  const local = reading.kind === 'local'
    ? reading.dateTime
    : toCalendarDateTime(reading.date, clock ? new Time(clock.hour, clock.minute) : new Time(9));
  return timeZone ? toZoned(local, timeZone) : local;
}
