'use client';

import { useId, type ComponentPropsWithRef } from 'react';
import { useLocale } from 'react-aria-components';
import { Inline } from '../layout/Layout';
import { useMessages } from '../messages/Messages';
import type { Strings } from '../messages/catalogue';
import { Heading } from '../text/Text';
import { cx } from '../shared';
import { ink, symbols } from './marks';

export interface RadarSeries {
  name: string;
  /** One value per label, from 0 to `max`. `null` where there is no reading yet. */
  values: readonly (number | null)[];
}
export interface RadarChartProps extends ComponentPropsWithRef<'figure'> {
  title: string;
  /** What each direction measures. The same unit and the same limit hold for all. */
  labels: readonly string[];
  /** Up to three: more shapes cannot be told apart. */
  series: readonly RadarSeries[];
  /** The value at the rim. Defaults to 1. */
  max?: number;
  /** Formats a value in the list. Defaults to a percentage of `max`. */
  formatValue?: (value: number) => string;
  strings?: Strings<'charts'>;
}

const RADIUS = 78;
/** The first three chart symbols, drawn: a disc, a square and a triangle. */
const marks = ['M-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0Z', 'M-3.6-3.6h7.2v7.2h-7.2Z', 'M0-4.6 4.4 3.4h-8.8Z'];

/**
 * The shape of one thing across several measures on one scale, with the
 * readings in a list beside it. The numbers around the shape follow the list,
 * clockwise from the top. Use it to see where something is strong and where it
 * is not; to compare amounts exactly, use `BarChart`.
 *
 * A direction with no reading stays open: it has no mark, and no line is drawn
 * to it, so a gap never looks like a low value. A shape needs three directions
 * with a reading in one series; with fewer, only the list is shown.
 */
export function RadarChart({ title, labels, series, max = 1, formatValue, strings, className, ...rest }: RadarChartProps) {
  const m = useMessages('charts', strings);
  const id = useId();
  const { locale } = useLocale();
  const format =
    formatValue ??
    ((v: number) => new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(v / max));
  const read = (v: number | null | undefined): v is number => v != null && Number.isFinite(v);
  const valid =
    labels.length > 0 && series.length > 0 && series.length <= 3 && max > 0 &&
    series.every((s) => s.values.length === labels.length);
  const shaped = valid && series.some((s) => s.values.filter(read).length >= 3);
  const at = (i: number, r: number) => {
    const angle = (i / labels.length) * 2 * Math.PI;
    return [Math.sin(angle) * r, -Math.cos(angle) * r].map((n) => Number(n.toFixed(2))) as [number, number];
  };
  const ring = (r: number) => 'M' + labels.map((_, i) => at(i, r).join(' ')).join('L') + 'Z';
  return (
    <figure {...rest} className={cx('able-Chart', className)} data-kind="radar" aria-labelledby={id}>
      <figcaption id={id}>
        <Heading role="title3">{title}</Heading>
      </figcaption>
      {!valid ? (
        <div role="status">{m.empty}</div>
      ) : (
        <>
          {series.length > 1 && (
            <Inline>
              {series.map((s, j) => (
                <Inline key={s.name} gap="xs">
                  <span aria-hidden style={{ color: ink(j) }}>{symbols[j]}</span>
                  {s.name}
                </Inline>
              ))}
            </Inline>
          )}
          <div className="able-RadarChart">
            {shaped && (
              <svg className="able-RadarChart-plot" aria-hidden="true" viewBox="-100 -100 200 200">
                {[0.5, 1].map((r) => <path key={r} className="able-RadarChart-grid" d={ring(RADIUS * r)} />)}
                {labels.map((label, i) => (
                  <path key={label} className="able-RadarChart-grid" d={'M0 0L' + at(i, RADIUS).join(' ')} />
                ))}
                {series.map((s, j) => {
                  const points = s.values.map((v, i) => (read(v) ? at(i, (RADIUS * Math.max(0, Math.min(max, v))) / max) : null));
                  const whole = points.every((p) => p !== null);
                  const sides = points.flatMap((p, i) => {
                    const next = points[(i + 1) % points.length];
                    return p && next ? ['M' + p.join(' ') + 'L' + next.join(' ')] : [];
                  });
                  return (
                    <g key={s.name} style={{ color: ink(j) }}>
                      {whole && <path className="able-RadarChart-area" d={'M' + points.map((p) => p!.join(' ')).join('L') + 'Z'} />}
                      <path className="able-RadarChart-line" d={sides.join('')} />
                      {points.map((p, i) => p && <path key={labels[i]} className="able-RadarChart-mark" transform={`translate(${p.join(' ')})`} d={marks[j]} />)}
                    </g>
                  );
                })}
                {labels.map((label, i) => {
                  const [x, y] = at(i, 91);
                  return <text key={label} className="able-RadarChart-number" x={x} y={y}>{i + 1}</text>;
                })}
              </svg>
            )}
            <ol className="able-RadarChart-list">
              {labels.map((label, i) => (
                <li key={label}>
                  <span aria-hidden className="able-RadarChart-index">{shaped ? i + 1 : null}</span>
                  <span>{label}</span>
                  <span className="able-RadarChart-values">
                    {series.map((s, j) => {
                      const v = s.values[i];
                      return (
                        <span key={s.name} data-missing={read(v) ? undefined : ''}>
                          {series.length > 1 && (
                            <>
                              <span aria-hidden style={{ color: ink(j) }}>{symbols[j]} </span>
                              <span className="able-visually-hidden">{s.name} </span>
                            </>
                          )}
                          {read(v) ? format(v) : m.missing}
                        </span>
                      );
                    })}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </>
      )}
    </figure>
  );
}
