'use client';

import { Button, Disclosure, DisclosurePanel, Heading } from 'react-aria-components';
import { Icon } from '../../react/icon/Icon';
import { cx } from '../../react/shared';
import { Issue } from '../Signals';
import { format, measure } from '../shared';
import { series, type SeriesProps } from '../series';
import { Sparkline } from '../sparkline/Sparkline';

export interface TrendChartProps extends SeriesProps {
  /** Format the time axis and table. Defaults to UTC. */
  formatTime?: (timeMs: number) => string;
}

function utc(time: number) {
  const date = new Date(time);
  return Number.isFinite(date.getTime()) ? date.toISOString().slice(11, 19) : 'Unknown';
}

/** A time-proportional plot with limit bands. Open Samples with Space or Enter to read exact values. */
export function TrendChart({ label, unit, samples, precision, limits, priority, formatTime = utc, className, ...rest }: TrendChartProps) {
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
          {data && <Issue issue={issue} />}
          <strong className="able-MachineValue">{data ? display : '—'}</strong> {unit}
        </span>
      </div>
      {data ? <>
        <div className="able-TrendChart-plot able-MachineNote" dir="ltr">
          <div className="able-TrendChart-scale" aria-hidden="true">
            {data.ticks.map(v => <span key={v}>{v}</span>)}
          </div>
          <div className="able-TrendChart-graph">
            {data.ticks.map(v => <span key={v} className="able-TrendChart-line" style={{ insetBlockStart: data.y(v) + '%' }} />)}
            {divisions.map(f => <span key={f} className="able-TrendChart-division" style={{ insetInlineStart: f * 100 + '%' }} />)}
            <Sparkline {...{ label, unit, samples, limits, precision, priority }} />
          </div>
          <div className="able-TrendChart-limits" aria-hidden="true">
            {last && <strong className="able-TrendChart-endpoint able-MachineSignal" data-priority={priority} data-excursion={issue || undefined} style={{ insetBlockStart: last.y + '%' }}>{display}</strong>}
            {limits?.map((v, i) => {
              const crowded = data.y(limits[0]) - data.y(limits[1]) <= 15 || (last && Math.abs(data.y(v) - last.y) <= 14);
              return <span key={i} style={{ insetBlockStart: data.y(v) + '%', visibility: crowded ? 'hidden' : undefined }}>{v}</span>;
            })}
          </div>
          <div className="able-TrendChart-time">
            {divisions.map(f => <span key={f} style={{ insetInlineStart: f * 100 + '%' }}>
              {formatTime(data.start + f * (data.end - data.start))}
            </span>)}
          </div>
        </div>
        {gap && <span className="able-MachineNote"><Icon name="offline" /> No data · {samples.length - data.count} missing</span>}
        <Disclosure>
          <Heading className="able-MachineRow">
            {limits && <span className="able-MachineNote">Limits <bdi dir="ltr">{limits[0]} – {limits[1]} {unit}</bdi></span>}
            <Button slot="trigger" className="able-MachineKey" data-variant="quiet">Samples ({samples.length})<Icon name="chevron-down" /></Button>
          </Heading>
          <DisclosurePanel>
            <table aria-label={label + ' samples'}>
              <thead><tr><th>Time{formatTime === utc && ' UTC'}</th><th>Value ({unit})</th></tr></thead>
              <tbody>{samples.map(([t, v], i) => <tr key={i}><td>{formatTime(t)}</td>
                <td>{v == null || !Number.isFinite(v) ? 'Missing' : format(v, precision)}</td></tr>)}</tbody>
            </table>
          </DisclosurePanel>
        </Disclosure>
      </> : <span className="able-MachineNote">No samples available</span>}
    </div>
  );
}
