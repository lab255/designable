import type { ComponentPropsWithRef } from 'react';

export type PanelProps = Omit<ComponentPropsWithRef<'div'>, 'children'>;
export type Quality = 'good' | 'stale' | 'bad';
export type AlarmPriority = 'high' | 'medium' | 'low';
export type Mode = 'off' | 'manual' | 'auto';
export type Limits = readonly [low: number, high: number];

export interface Measurement extends PanelProps {
  label: string;
  value: number | null;
  unit: string;
  quality?: Quality;
  /** Severity of a limit excursion. Stale or invalid samples never claim a live alarm. */
  priority?: AlarmPriority;
  /** Fixed decimal places. Omit to preserve the supplied precision. */
  precision?: number;
}

export function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

export function format(value: number, precision?: number) {
  return precision == null ? String(value) : value.toFixed(clamp(precision, 0, 20));
}

export function measure(value: number | null, quality: Quality = 'good', limits?: Limits, precision?: number) {
  const bad = value == null || !Number.isFinite(value) || quality === 'bad';
  const issue: '' | 'badQuality' | 'stale' | 'aboveLimit' | 'belowLimit' = bad ? 'badQuality' : quality === 'stale' ? 'stale'
    : limits && value < limits[0] ? 'belowLimit'
    : limits && value > limits[1] ? 'aboveLimit' : '';
  return { bad, issue, display: bad ? '—' : format(value, precision) };
}

export function scale(min: number, max: number) {
  return (value: number) => clamp((value - min) / (max - min), 0, 1);
}

/** Map digits without parsing drafts or re-rounding a controller's precision.
 * The edit buffer remains ASCII, including incomplete values and leading zeroes. */
export function machineNumbers(locale: string) {
  const formatter = new Intl.NumberFormat(locale, { useGrouping: false });
  const parts = formatter.formatToParts(-1.5);
  const decimal = parts.find(p => p.type === 'decimal')!.value;
  const minus = parts.find(p => p.type === 'minusSign')!.value;
  const digits = Array.from({ length: 10 }, (_, i) => formatter.format(i));
  const ascii = new Map(digits.map((digit, i) => [digit, String(i)]));
  ascii.set(decimal, '.');
  ascii.set(',', '.');
  ascii.set(minus, '-');
  function display(value: string | number) {
    return String(value).replace(/[0-9.-]/g, c => c === '.' ? decimal : c === '-' ? minus : digits[Number(c)]!);
  }
  function parse(text: string) {
    return Array.from(text, c => ascii.get(c) ?? c).join('');
  }
  return { locale, decimal, display, parse };
}
