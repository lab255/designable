import { CalendarDate, CalendarDateTime } from '@internationalized/date';
import { describe, expect, it } from 'vitest';
import { parseDateText, type ParseDateOptions } from './parseDate';
import { fitIso, readIso } from './pasteIso';
import { prepareZoneIndex, searchZones, zoneIndex, zoneName, zonePlaces } from './timeZone';
import { describeRange, parseRange, resolveRange, stringifyRange, type DateSelection } from './range';

// A Wednesday.
const today = new CalendarDate(2026, 3, 18);
const read = (text: string, locale = 'en-GB', options: Partial<ParseDateOptions> = {}) => {
  const result = parseDateText(text, { locale, today, ...options });
  if (result.kind !== 'date') return result.kind;
  return result.time ? `${result.date} ${result.time}` : String(result.date);
};

describe('parseDateText', () => {
  it.each([
    ['2026-03-12', '2026-03-12'], ['12/3', '2026-03-12'], ['12.3.', '2026-03-12'], ['12/3/27', '2027-03-12'], ['12 3 2027', '2027-03-12'],
    ['3 Mar', '2026-03-03'], ['3rd of March', '2026-03-03'], ['mar 3 2027', '2027-03-03'], ['Fri 3 april', '2026-04-03'], ['march 2027', '2027-03-01'],
    ['14032026', '2026-03-14'], ['4/7/88', '1988-07-04'], ['21', '2026-03-21'],
    ['today', '2026-03-18'], ['Tomorrow', '2026-03-19'], ['yesterday', '2026-03-17'], ['in 3 days', '2026-03-21'], ['2 weeks ago', '2026-03-04'],
    ['next week', '2026-03-25'], ['+3d', '2026-03-21'], ['-1m', '2026-02-18'], ['2 weeks', '2026-04-01'], ['3d ago', '2026-03-15'], ['this week', '2026-03-18'], ['last year', '2025-03-18'],
    ['fri', '2026-03-20'], ['wednesday', '2026-03-18'], ['next fri', '2026-03-27'], ['last fri', '2026-03-13'], ['last wed', '2026-03-11'],
    ['12/25', '2026-12-25'],
  ])('reads "%s" as %s', (text, date) => expect(read(text)).toBe(date));

  it.each(['', 'soon', 'friyay', 'next', '99', '40/40', '3 blah', '1/2/3/4', 'm', 'ju'])('does not guess at "%s"', (text) => expect(read(text)).toBe('unreadable'));

  it('says when there is no such day', () => {
    expect(read('31 feb')).toBe('no-such-day');
    expect(read('29/2/2027')).toBe('no-such-day');
    expect(read('29/2/2028')).toBe('2028-02-29');
  });

  it('follows the locale', () => {
    expect(read('12/3', 'en-US')).toBe('2026-12-03');
    expect(read('3. März', 'de-DE')).toBe('2026-03-03');
    expect(read('morgen', 'de-DE')).toBe('2026-03-19');
    expect(read('3 mars', 'fr-FR')).toBe('2026-03-03');
    expect(read('3月12日', 'ja-JP')).toBe('2026-03-12');
    expect(read('2027年3月12日', 'ja-JP')).toBe('2027-03-12');
    expect(read('١٢/٣', 'ar-EG')).toBe('2026-03-12');
    expect(read('12/3/2569', 'th-TH')).toBe('2026-03-12');
    expect(read('mar', 'es-ES')).toBe('2026-03-24');
    expect(read('3 mar', 'es-ES')).toBe('2026-03-03');
  });

  it('takes its words from a translation', () => {
    const french = { today: "aujourd'hui", tomorrow: 'demain', yesterday: 'hier', this: 'ce, cette', next: 'prochain, prochaine', last: 'dernier, dernière', ahead: 'dans', back: 'il y a', day: 'jour, jours, j', week: 'semaine, semaines, s', month: 'mois, m', year: 'an, ans, année', joining: 'le', ordinals: 'er', at: 'à' };
    const fr = (text: string, options = {}) => read(text, 'fr-FR', { words: french, ...options });
    expect(fr('Demain')).toBe('2026-03-19');
    expect(fr('vendredi prochain')).toBe('2026-03-27');
    expect(fr('ven dernier')).toBe('2026-03-13');
    expect(fr('semaine prochaine')).toBe('2026-03-25');
    expect(fr('année dernière')).toBe('2025-03-18');
    expect(fr('il y a 2 semaines')).toBe('2026-03-04');
    expect(fr('dans 3 jours')).toBe('2026-03-21');
    expect(fr('+3j')).toBe('2026-03-21');
    expect(fr('le 1er avril')).toBe('2026-04-01');
    expect(fr('demain à 14:30', { withTime: true })).toBe('2026-03-19 14:30:00');
    // English still works, and a partial translation keeps the rest.
    expect(fr('next fri')).toBe('2026-03-27');
    expect(read('mañana', 'es-ES', { words: { next: 'próximo' } })).toBe('2026-03-19');
    expect(read('viernes próximo', 'es-ES', { words: { next: 'próximo' } })).toBe('2026-03-27');
    expect(read('3 de marzo', 'es-ES')).toBe('2026-03-03');
    expect(read('übermorgen', 'de-DE')).toBe('2026-03-20');
    expect(read('today', 'de-DE')).toBe('2026-03-18');
  });

  it('picks the year that fits the limits', () => {
    expect(read('3 jan', 'en-GB', { minValue: today })).toBe('2027-01-03');
    expect(read('3 dec', 'en-GB', { maxValue: today })).toBe('2025-12-03');
  });

  it('reads a time when asked', () => {
    expect(read('fri 14:30', 'en-GB', { withTime: true })).toBe('2026-03-20 14:30:00');
    expect(read('tomorrow 9am', 'en-GB', { withTime: true })).toBe('2026-03-19 09:00:00');
    expect(read('12/3 at 12 pm', 'en-GB', { withTime: true })).toBe('2026-03-12 12:00:00');
    expect(read('2026-03-12T08:05', 'en-GB', { withTime: true })).toBe('2026-03-12 08:05:00');
    expect(read('12/3 11 p.m.', 'en-GB', { withTime: true })).toBe('2026-03-12 23:00:00');
    expect(read('14:30', 'en-GB', { withTime: true })).toBe('2026-03-18 14:30:00');
    expect(read('fri 25:00', 'en-GB', { withTime: true })).toBe('unreadable');
  });
});

describe('ranges', () => {
  const days = (text: string, locale = 'en-GB') => {
    const { start, end } = resolveRange(parseRange(text)!, { locale, today });
    return `${start} ${end}`;
  };
  it('works out relative ranges from today', () => {
    expect(days('last-7-day')).toBe('2026-03-12 2026-03-18');
    expect(days('last-2-week')).toBe('2026-03-05 2026-03-18');
    expect(days('next-1-month')).toBe('2026-03-18 2026-04-17');
    expect(days('this-week')).toBe('2026-03-16 2026-03-18');
    expect(days('this-week', 'en-US')).toBe('2026-03-15 2026-03-18');
    expect(days('this-quarter')).toBe('2026-01-01 2026-03-18');
    expect(days('last-quarter')).toBe('2025-10-01 2025-12-31');
    expect(days('last-month')).toBe('2026-02-01 2026-02-28');
    expect(days('next-year')).toBe('2027-01-01 2027-12-31');
    expect(days('last-day')).toBe('2026-03-17 2026-03-17');
  });
  it('survives being saved', () => {
    for (const text of ['last-7-day', 'this-month', '2026-03-01..2026-03-18']) expect(stringifyRange(parseRange(text)!)).toBe(text);
    const relative: DateSelection = { type: 'rolling', direction: 'last', count: 7, unit: 'day' };
    expect(JSON.parse(JSON.stringify(relative))).toEqual(relative);
    for (const text of ['', 'last-0-day', 'this-3-day', '2026-02-31..2026-03-01', '2026-03-18..2026-03-01', 'x..y']) expect(parseRange(text)).toBeNull();
  });
  it('says what was asked for', () => {
    expect(describeRange(parseRange('last-7-day')!, 'en-GB')).toBe('Last 7 days');
    expect(describeRange(parseRange('last-quarter')!, 'en-GB')).toBe('Last quarter');
    expect(describeRange(parseRange('this-day')!, 'en-GB')).toBe('Today');
  });
});

describe('readIso and fitIso', () => {
  const fit = (text: string, options: Parameters<typeof fitIso>[1]) => {
    const reading = readIso(text);
    return reading && String(fitIso(reading, options));
  };

  it('reads dates, local times and moments, and nothing else', () => {
    expect(readIso('2026-03-18')?.kind).toBe('date');
    expect(readIso(' 2026-03-18T13:30 ')?.kind).toBe('local');
    expect(readIso('2026-03-18 13:30:05')?.kind).toBe('local');
    for (const text of ['2026-03-18T04:30:00Z', '2026-03-18T13:30+09:00', '2026-03-18T13:30+0900', '2026-03-18T13:30:00.250+09', '2026-03-18T13:30[Asia/Tokyo]']) {
      expect(readIso(text)?.kind).toBe('instant');
    }
    for (const text of ['18/03/2026', 'next fri', '2026-02-30', '2026-03-18T25:00', '20260318', '']) expect(readIso(text)).toBeNull();
  });

  it('moves a moment to the field’s zone before taking its date and time', () => {
    expect(fit('2026-03-18T04:30:00Z', { hasTime: true, timeZone: 'Asia/Tokyo' })).toBe('2026-03-18T13:30:00+09:00[Asia/Tokyo]');
    expect(fit('2026-03-18T13:30+09:00', { hasTime: true, timeZone: 'America/New_York' })).toBe('2026-03-18T00:30:00-04:00[America/New_York]');
    expect(fit('2026-03-18T13:30[Asia/Tokyo]', { hasTime: true, timeZone: 'UTC' })).toBe('2026-03-18T04:30:00+00:00[UTC]');
    // A date-only field takes the day it is in the field's zone.
    expect(fit('2026-03-18T20:00:00Z', { hasTime: false, timeZone: 'Asia/Tokyo' })).toBe('2026-03-19');
  });

  it('keeps the field’s time of day for a date alone, and takes a local time as it is', () => {
    expect(fit('2026-03-18', { hasTime: false })).toBe('2026-03-18');
    expect(fit('2026-03-18', { hasTime: true, current: new CalendarDateTime(2026, 1, 2, 22, 15) })).toBe('2026-03-18T22:15:00');
    expect(fit('2026-03-18', { hasTime: true })).toBe('2026-03-18T09:00:00');
    expect(fit('2026-03-18T13:30', { hasTime: true, timeZone: 'Europe/Lisbon' })).toBe('2026-03-18T13:30:00+00:00[Europe/Lisbon]');
    expect(fit('2026-03-18T13:30', { hasTime: false })).toBe('2026-03-18');
  });
});

describe('prepareZoneIndex', () => {
  it('resumes an unfinished day across remounts and evicts old days', () => {
    const build = (day: number) => prepareZoneIndex(['Asia/Tokyo', 'UTC'], new Date(Date.UTC(2035, 0, day)), 'en-GB');
    const first = build(1);
    expect(first.step()).toBe(false);
    expect(build(1)).toBe(first);
    const entries = first.finish();
    for (const day of [2, 3, 4]) build(day);
    expect(build(1).result()).toBe(entries);
    build(5);
    expect(build(1).result()).toBe(entries);
    for (const day of [6, 7, 8, 9]) build(day);
    expect(build(1).result()).toBeNull();
  });
});

describe('searchZones', () => {
  const index = zoneIndex(['UTC', 'America/Los_Angeles', 'America/New_York', 'America/Sao_Paulo', 'Asia/Kolkata', 'Asia/Tokyo', 'Europe/London', 'Pacific/Auckland'], new Date('2026-03-18T12:00:00Z'), 'en-GB');
  const first = (query: string) => searchZones(index, query)[0]?.id;

  it('filters immediately by city and region before offset formatting', () => {
    const places = zonePlaces(['America/New_York', 'Europe/Paris', 'Asia/Calcutta']);
    expect(searchZones(places, 'new york').map(entry => entry.id)).toEqual(['America/New_York']);
    expect(searchZones(places, 'asia kolkata')[0]?.id).toBe('Asia/Calcutta');
    expect(searchZones(places, 'Europe')[0]?.id).toBe('Europe/Paris');
    expect(searchZones(places, '')).toBe(places);
  });

  it('accepts ISO offsets and a pasted minus sign', () => {
    expect(first('UTC+05:30')).toBe('Asia/Kolkata');
    expect(first('−04:00')).toBe('America/New_York');
  });

  it('finds a zone by city, country, abbreviation or offset', () => {
    expect(first('tok')).toBe('Asia/Tokyo');
    expect(first('sao paulo')).toBe('America/Sao_Paulo');
    expect(first('São')).toBe('America/Sao_Paulo');
    expect(first('pst')).toBe('America/Los_Angeles');
    expect(first('+5:30')).toBe('Asia/Kolkata');
    expect(first('utc+9')).toBe('Asia/Tokyo');
    expect(first('new zealand')).toBe('Pacific/Auckland');
  });

  it('names a city by its current name where the browser lists an old one', () => {
    expect(zoneName('Asia/Calcutta', new Date('2026-03-18T12:00:00Z'), 'en-GB').city).toBe('Kolkata');
    expect(searchZones(zoneIndex(['Asia/Calcutta'], new Date('2026-03-18T12:00:00Z'), 'en-GB'), 'kolkata')[0]?.label).toMatch(/^Kolkata/);
  });

  it('ranks a city that starts with the text before a word inside another name', () => {
    expect(searchZones(index, 'lo').map(({ id }) => id).slice(0, 2)).toEqual(['America/Los_Angeles', 'Europe/London']);
  });

  it('needs every word, and gives everything back for nothing typed', () => {
    expect(searchZones(index, 'new york tokyo')).toEqual([]);
    expect(searchZones(index, '  ')).toHaveLength(index.length);
  });
});
