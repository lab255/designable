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
  const issue = bad ? 'Bad quality' : quality === 'stale' ? 'Stale'
    : limits && value < limits[0] ? 'Below limit'
    : limits && value > limits[1] ? 'Above limit' : '';
  return { bad, issue, display: bad ? '—' : format(value, precision) };
}

export function scale(min: number, max: number) {
  return (value: number) => clamp((value - min) / (max - min), 0, 1);
}

export function title(word: string) {
  return word.charAt(0).toUpperCase() + word.slice(1);
}
