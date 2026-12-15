import type { AlarmPriority, Limits, PanelProps } from './shared';

export type Sample = readonly [timeMs: number, value: number | null];
export interface SeriesProps extends PanelProps {
  label: string;
  unit: string;
  /** Oldest first, in epoch milliseconds. Null readings break the trace. */
  samples: readonly Sample[];
  limits?: Limits;
  priority?: AlarmPriority;
  precision?: number;
}

export function series(samples: readonly Sample[], limits?: Limits) {
  let low = Infinity;
  let high = -Infinity;
  let count = 0;
  for (const [, value] of samples) {
    if (value == null || !Number.isFinite(value)) continue;
    low = Math.min(value, low);
    high = Math.max(value, high);
    count++;
  }
  if (!count) return null;
  const bottom = Math.min(low, limits?.[0] ?? low);
  const top = Math.max(high, limits?.[1] ?? high);
  // Round outward to familiar engineering intervals, even for a flat trace.
  const span = top - bottom || Math.abs(top) || 1;
  const base = 10 ** Math.floor(Math.log10(span / 4));
  const step = [1, 2, 2.5, 5, 10].find(n => n * base >= span / 4)! * base;
  const first = Math.floor((bottom - span * 0.07) / step);
  const last = Math.ceil((top + span * 0.07) / step);
  if (!Number.isFinite(last - first) || last - first > 10) return null;
  const min = first * step;
  const max = last * step;
  const ticks = Array.from({ length: last - first + 1 }, (_, i) => Number(((last - i) * step).toPrecision(12)));
  const y = (value: number) => 100 * (max - value) / (max - min);
  const start = samples[0]![0];
  const end = samples.at(-1)![0];
  if (!Number.isFinite(end - start)) return null;
  const points = samples.map(([time, v]) => {
    if (!Number.isFinite(time) || v == null || !Number.isFinite(v)) return null;
    const x = end > start ? 100 * (time - start) / (end - start) : 50;
    return { x, y: y(v), value: v };
  });
  const path = points.map((p, i) => p ? (points[i - 1] ? 'L' : 'M') + p.x + ' ' + p.y : '').join('');
  // Mark the whole unknown interval between adjacent valid samples.
  const gaps: { from: number; to: number }[] = [];
  for (let i = 0; i < points.length; i++) {
    if (points[i]) continue;
    const from = points[i - 1]?.x ?? 0;
    while (i < points.length && !points[i]) i++;
    gaps.push({ from, to: points[i]?.x ?? 100 });
  }
  return { path, points, start, end, min, max, low, high, y, count, ticks, gaps };
}
