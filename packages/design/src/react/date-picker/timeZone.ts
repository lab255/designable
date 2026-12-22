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

/** Old names some browsers still list, for the names the cities use now. */
const RENAMED: Record<string, string> = { Calcutta: 'Kolkata', Saigon: 'Ho Chi Minh', Katmandu: 'Kathmandu', Rangoon: 'Yangon', Kiev: 'Kyiv', Godthab: 'Nuuk', Faeroe: 'Faroe', Asmera: 'Asmara' };

function placeName(id: string) {
  const parts = id.split('/');
  const last = parts.at(-1)!;
  return { id, city: (RENAMED[last] ?? last).replaceAll('_', ' '), region: parts.length > 1 ? parts[0]! : '' };
}

export function zoneName(id: string, at: Date, locale: string): ZoneName {
  const offset = new Intl.DateTimeFormat(locale, { timeZone: id, timeZoneName: 'shortOffset' }).formatToParts(at).find(({ type }) => type === 'timeZoneName')?.value ?? '';
  return { ...placeName(id), offset };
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

/** A zone ready to be searched: its words are worked out once, not on every keystroke. */
export interface ZoneEntry extends ZoneName {
  /** "Tokyo, GMT+9": what the field shows once it is chosen. */
  label: string;
  /** The country, in the reader's language, where the browser can say: "Japan". */
  country: string;
  /** The zone's own name, in the reader's language: "Japan Standard Time". */
  long: string;
  /** Everything it answers to, folded: city, country, region, names, abbreviation, offset. */
  words: string;
  /** The city, folded, for ranking. */
  place: string;
}

/** Lower case, no accents, punctuation to spaces: "São Paulo" and "sao paulo" are one. */
export function fold(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[_/,()]+/g, ' ').replace(/\s+/g, ' ').trim();
}

/** City and region search is available before any Intl work has run. */
export function zonePlaces(ids: readonly string[]): ZoneEntry[] {
  return ids.map((id) => {
    const name = placeName(id);
    return {
      ...name, label: name.city, offset: '', country: '', long: '',
      place: fold(name.city), words: fold(name.city + ' ' + id),
    };
  });
}

const countries = new Map<string, Map<string, string>>();

/** Which country each zone belongs to, where the browser knows (`Intl.Locale` time zones). Worked out once per language, a row of codes per step. */
function* countrySteps(locale: string): Generator<void, Map<string, string>> {
  const known = countries.get(locale);
  if (known) return known;
  const map = new Map<string, string>();
  const names = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames([locale], { type: 'region', fallback: 'none' }) : null;
  for (let first = 0; names && first < 26; first += 1) {
    for (let second = 0; second < 26; second += 1) {
      const code = String.fromCharCode(65 + first, 65 + second);
      let zones: string[] | undefined;
      try {
        const place = new Intl.Locale(`und-${code}`) as Intl.Locale & { getTimeZones?: () => string[] | undefined; timeZones?: string[] };
        zones = place.getTimeZones?.() ?? place.timeZones;
      } catch { continue; }
      if (!zones?.length) continue;
      const name = names.of(code);
      if (name) for (const zone of zones) if (!map.has(zone)) map.set(zone, name);
    }
    yield;
  }
  countries.set(locale, map);
  return map;
}

/** One zone's entry: its name and offset on the day `at`, and every word it can be found by. */
export function zoneEntry(id: string, at: Date, locale: string, country = ''): ZoneEntry {
  const name = zoneName(id, at, locale);
  const part = (format: Intl.DateTimeFormat, when = at) =>
    format.formatToParts(when).find(({ type }) => type === 'timeZoneName')?.value ?? '';
  const long = id === 'UTC' ? '' : part(new Intl.DateTimeFormat(locale, { timeZone: id, timeZoneName: 'long' }));
  // "PST", "PDT", "PT": the English abbreviations people type, winter and summer, where there are any.
  const year = at.getUTCFullYear();
  const english: string[] = [];
  if (id !== 'UTC') {
    const short = new Intl.DateTimeFormat('en-US', { timeZone: id, timeZoneName: 'short' });
    english.push(part(short, new Date(Date.UTC(year, 0, 15))), part(short, new Date(Date.UTC(year, 6, 15))),
      part(new Intl.DateTimeFormat('en-US', { timeZone: id, timeZoneName: 'shortGeneric' })));
  }
  const abbreviation = [...new Set(english.filter((name) => /^[A-Z]{2,5}$/.test(name)))].join(' ');
  // "GMT+9" is also found as "UTC+9" and "+9".
  const offset = name.offset.replace(/^GMT/, '');
  return {
    ...name,
    label: id === 'UTC' ? 'UTC' : `${name.city}, ${name.offset}`,
    country,
    long,
    place: fold(name.city),
    words: fold([name.city, country, name.region, long, abbreviation, id, name.offset, offset && `UTC${offset} ${offset}`].join(' ')),
  };
}

// Retain a few recent days, including unfinished builds when the picker closes.
const indexes = new Map<string, ZoneIndexBuild>();
const MAX_ZONE_INDEXES = 4;

/** A zone index being built a little at a time, so opening a picker never waits for four hundred zones. */
export interface ZoneIndexBuild {
  /** The index, once it is complete. */
  result: () => ZoneEntry[] | null;
  /** Does a little more. Returns whether it is complete. */
  step: () => boolean;
  /** Does the rest now. */
  finish: () => ZoneEntry[];
}

/**
 * Every zone given, with its offset on the day `at` and the words it can be
 * found by. Kept per language and day, so a picker that opens again does no
 * work at all.
 */
export function prepareZoneIndex(ids: readonly string[], at: Date, locale: string): ZoneIndexBuild {
  const key = `${locale}|${at.toISOString().slice(0, 10)}|${ids.join(',')}`;
  const cached = indexes.get(key);
  if (cached) {
    indexes.delete(key);
    indexes.set(key, cached);
    return cached;
  }
  let done: ZoneEntry[] | null = null;
  function* steps(): Generator<void, ZoneEntry[]> {
    const country = yield* countrySteps(locale);
    const entries: ZoneEntry[] = [];
    for (const id of ids) {
      entries.push(zoneEntry(id, at, locale, country.get(id)));
      yield;
    }
    return entries;
  }
  const run = steps();
  const step = () => {
    if (done) return true;
    const next = run.next();
    if (next.done) done = next.value;
    return !!done;
  };
  const build = {
    result: () => done,
    step,
    finish: () => {
      while (!step());
      return done!;
    },
  };
  if (indexes.size >= MAX_ZONE_INDEXES) indexes.delete(indexes.keys().next().value!);
  indexes.set(key, build);
  return build;
}

/** The whole index at once. */
export function zoneIndex(ids: readonly string[], at: Date, locale: string): ZoneEntry[] {
  return prepareZoneIndex(ids, at, locale).finish();
}

/**
 * The zones that match what was typed, best first: a city that starts with
 * it, then any word that does, then anything that contains it. Every word
 * typed must match. Nothing is formatted here, only compared.
 */
export function searchZones(index: readonly ZoneEntry[], query: string): ZoneEntry[] {
  // Accept ISO-style zero padding and the typographic minus in pasted offsets.
  const terms = fold(query).replace(/−/g, '-').replace(/([+-])0(\d)/g, '$1$2').replace(/([+-]\d{1,2}):00\b/g, '$1').split(' ').filter(Boolean);
  if (terms.length === 0) return index as ZoneEntry[];
  const ranked: [number, ZoneEntry][] = [];
  for (const entry of index) {
    let rank = 0;
    for (const term of terms) {
      const at = entry.words.indexOf(term);
      if (at < 0) { rank = -1; break; }
      rank += entry.place.startsWith(term) ? 0 : at === 0 || entry.words[at - 1] === ' ' ? 1 : 2;
    }
    if (rank >= 0) ranked.push([rank, entry]);
  }
  return ranked.sort((a, b) => a[0] - b[0]).map(([, entry]) => entry);
}
