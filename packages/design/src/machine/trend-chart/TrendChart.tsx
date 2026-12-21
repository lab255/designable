'use client';

import { chartOverlay, type ChartOverlay } from '../../react/charts/overlay';

import { useMessages } from '../../react/messages/Messages';
import type { Strings } from '../../react/messages/catalogue';
import { useMachineNumbers } from '../useMachineNumbers';
import { useMemo, type ReactNode } from 'react';
import { Button, Disclosure, DisclosurePanel, Heading } from 'react-aria-components';
import { Icon } from '../../react/icon/Icon';
import { cx } from '../../react/shared';
import { Issue } from '../Signals';
import { format, measure, scale } from '../shared';
import { series, type SeriesProps } from '../series';
import { Sparkline } from '../sparkline/Sparkline';

export interface TrendChartProps extends SeriesProps {
  strings?: Strings<'machineValue'>;
  /** Format the time axis and table. Defaults to UTC. */
  formatTime?: (timeMs: number) => string;
  /**
   * Draw an annotation over the trace with absolute positioning. The visible
   * interval runs from start to end in epoch milliseconds. x(timeMs) gives
   * the fraction across the plot, clamped to 0–1. A single instant maps to
   * the centre. line(value, label) draws a dashed reference at the value.
   * Empty plots omit the overlay. Give each annotation a label.
   */
  overlay?: (plot: ChartOverlay) => ReactNode;
}

/** A time-proportional plot with limit bands. Open Samples with Space or Enter to read exact values. */
export function TrendChart({ label, unit, samples, precision, limits, priority, formatTime, overlay, className, strings, ...rest }: TrendChartProps) {
  const m = useMessages('machineValue', strings);
  const numbers = useMachineNumbers();
  const clock = useMemo(() => new Intl.DateTimeFormat(numbers.locale, {
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', timeZone: 'UTC',
  }), [numbers.locale]);
  function time(ms: number) {
    if (formatTime) return formatTime(ms);
    return Number.isFinite(new Date(ms).getTime()) ? clock.format(ms) : m.unknownTime;
  }
  const data = series(samples, limits);
  const { display, issue } = measure(samples.at(-1)?.[1] ?? null, 'good', limits, precision);
  const divisions = [0, 0.25, 0.5, 0.75, 1];
  const last = data?.points.at(-1);
  const gap = data && data.count < samples.length;
  return (
    <div role="group" aria-label={label} {...rest} className={cx('able-TrendChart able-MachinePanel', className)}>
      <div className="able-MachineRow">
        <span className="able-MachineLabel">{label}</span>
        <span aria-label={label} role="status" aria-live="polite" aria-atomic="true"
          className="able-TrendChart-current able-MachineSignal" data-priority={priority} data-issue={data && issue || undefined}>
          {data && <Issue messages={m} issue={issue} />}
          <span><strong className="able-MachineValue">{data ? numbers.display(display) : '—'}</strong> {unit}</span>
        </span>
      </div>
      {data ? <>
        <div className="able-TrendChart-plot able-MachineNote" dir="ltr">
          <div className="able-TrendChart-scale" aria-hidden="true">
            {data.ticks.map(v => <span key={v}>{numbers.display(v)}</span>)}
          </div>
          <div className="able-TrendChart-graph">
            {data.ticks.map(v => <span key={v} className="able-TrendChart-line" style={{ insetBlockStart: data.y(v) + '%' }} />)}
            {divisions.map(f => <span key={f} className="able-TrendChart-division" style={{ insetInlineStart: f * 100 + '%' }} />)}
            <Sparkline {...{ strings, label, unit, samples, limits, precision, priority }} />
            {overlay?.(chartOverlay(data.start, data.end,
              data.end > data.start ? scale(data.start, data.end) : () => 0.5,
              data.y, data.min, data.max, value => numbers.display(format(value, precision)) + (unit ? ' ' + unit : '')))}
          </div>
          <div className="able-TrendChart-limits" aria-hidden="true">
            {last && <strong className="able-TrendChart-endpoint able-MachineSignal" data-priority={priority} data-excursion={issue || undefined} style={{ insetBlockStart: last.y + '%' }}>{numbers.display(display)}</strong>}
            {limits?.map((v, i) => {
              const crowded = data.y(limits[0]) - data.y(limits[1]) <= 15 || (last && Math.abs(data.y(v) - last.y) <= 14);
              return <span key={i} style={{ insetBlockStart: data.y(v) + '%', visibility: crowded ? 'hidden' : undefined }}>{numbers.display(v)}</span>;
            })}
          </div>
          <div className="able-TrendChart-time">
            {divisions.map(f => <span key={f} style={{ insetInlineStart: f * 100 + '%' }}>
              {time(data.start + f * (data.end - data.start))}
            </span>)}
          </div>
        </div>
        {gap && <span className="able-MachineNote"><Icon name="offline" /> {m.gap(samples.length - data.count, numbers.locale)}</span>}
        <Disclosure>
          <Heading className="able-MachineRow">
            {limits && <span className="able-MachineNote">{m.limits(numbers.display(limits[0]), numbers.display(limits[1]), unit)}</span>}
            <Button slot="trigger" className="able-MachineKey" data-variant="quiet">{m.samples(samples.length, numbers.locale)}<Icon name="chevron-down" /></Button>
          </Heading>
          <DisclosurePanel>
            <table aria-label={m.table(label)}>
              <thead><tr><th>{formatTime ? m.time : m.timeUtc}</th><th>{m.value(unit)}</th></tr></thead>
              <tbody>{samples.map(([t, v], i) => <tr key={i}><td>{time(t)}</td>
                <td>{v == null || !Number.isFinite(v) ? m.missing : numbers.display(format(v, precision))}</td></tr>)}</tbody>
            </table>
          </DisclosurePanel>
        </Disclosure>
      </> : <span className="able-MachineNote">{m.empty}</span>}
    </div>
  );
}
