import { CalendarDate } from '@internationalized/date';
import { describe, expect, it } from 'vitest';
import { parseDateText, type ParseDateOptions } from './parseDate';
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
