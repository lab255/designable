import { getLocalTimeZone, type ZonedDateTime } from '@internationalized/date';
import type { MessageCatalogue } from '../messages/catalogue';

export interface ZoneName {
  id: string;
  /** "Tokyo", "Buenos Aires": the place, as the zone database names it. */
  city: string;
  /** "Asia", "America". Empty for UTC. */
  region: string;
  /** "GMT+9" on the day asked about, so summer time is right. */
  offset: string;
}

export function zoneName(id: string, at: Date, locale: string): ZoneName {
  const parts = id.split('/');
  const offset = new Intl.DateTimeFormat(locale, { timeZone: id, timeZoneName: 'shortOffset' }).formatToParts(at).find(({ type }) => type === 'timeZoneName')?.value ?? '';
  return { id, city: parts.at(-1)!.replaceAll('_', ' '), region: parts.length > 1 ? parts[0]! : '', offset };
}

/** Every zone this browser knows, UTC first. */
export function allTimeZones(): string[] {
  const known = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [getLocalTimeZone()];
  return ['UTC', ...known.filter((id) => id !== 'UTC')];
}

const sameOffset = (value: ZonedDateTime, other: string) => {
  const at = value.toDate();
  return zoneName(value.timeZone, at, 'en').offset === zoneName(other, at, 'en').offset;
};

/** The zone in words, and what the value is on the reader's own clock: "Tokyo time, GMT+9" and "04:30 on 18 Mar where you are". */
export function describeZone(zone: string, value: ZonedDateTime | null, locale: string, m: MessageCatalogue['datePicker'], home = getLocalTimeZone()): { name: string; note: string } {
  const { city, offset } = zoneName(zone, value?.toDate() ?? new Date(), locale);
  const name = zone === 'UTC' ? 'UTC' : m.zone(city, offset);
  if (zone === home) return { name, note: m.ownZone };
  if (!value) {
    const own = zoneName(home, new Date(), locale);
    return { name, note: m.youAreIn(home === 'UTC' ? 'UTC' : m.zone(own.city, own.offset)) };
  }
  if (sameOffset(value, home)) return { name, note: m.sameTime };
  const format = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { timeZone: home, ...options }).format(value.toDate());
  return { name, note: m.localTime(format({ hour: 'numeric', minute: '2-digit' }), format({ day: 'numeric', month: 'short' })) };
}
