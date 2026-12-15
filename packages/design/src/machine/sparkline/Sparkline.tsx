'use client';

import { useId } from 'react';
import { cx } from '../../react/shared';
import { format } from '../shared';
import { series, type SeriesProps } from '../series';

export type { Sample } from '../series';
export interface SparklineProps extends SeriesProps {}

/** A time-proportional trace with marked dropouts. Excursions keep their real crossing points. */
export function Sparkline({ label, unit, samples, limits, precision, className, priority, ...rest }: SparklineProps) {
  const data = series(samples, limits);
  const clip = useId();
  const last = data?.points.at(-1);
  const outside = last && limits && (last.value < limits[0] || last.value > limits[1]);
  const latest = !last ? 'Latest sample missing' :
    format(last.value, precision) + ' ' + unit + (outside ? ', outside limits' : '');
  const summary = !data ? 'No data' : [
    latest, 'Low ' + format(data.low, precision), 'High ' + format(data.high, precision),
    data.count + ' of ' + samples.length + ' samples',
  ].join(', ');
  return (
    <div role="img" aria-label={label + ', ' + summary} {...rest}
      className={cx('able-Sparkline able-MachineSignal', className)} data-priority={priority}>
      {data ? <>
        {data.gaps.map(({ from, to }) => <span key={from} aria-hidden="true" className="able-Sparkline-gap"
          style={{ insetInlineStart: from + '%', inlineSize: to - from + '%' }} />)}
        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
          {limits && <>
            <defs><clipPath id={clip}>
              <rect width="100" height={data.y(limits[1])} />
              <rect width="100" y={data.y(limits[0])} height={100 - data.y(limits[0])} />
            </clipPath></defs>
            <rect className="able-Sparkline-bands" width="100" height="100" clipPath={'url(#' + clip + ')'} />
            <path className="able-Sparkline-limit" d={'M0 ' + data.y(limits[0]) + 'H100 M0 ' + data.y(limits[1]) + 'H100'} />
          </>}
          <path className="able-Sparkline-trace" d={data.path} />
          {limits && <path className="able-Sparkline-trace" data-outside="" d={data.path} clipPath={'url(#' + clip + ')'} />}
        </svg>
        <svg aria-hidden="true" className="able-Sparkline-dots">
          {data.points.map((p, i, points) => p && (i === points.length - 1 || (!points[i-1] && !points[i+1])) &&
            <circle key={i} cx={p.x + '%'} cy={p.y + '%'} r="3.5" fill="currentColor"
              data-outside={limits && (p.value < limits[0] || p.value > limits[1]) || undefined} />)}
        </svg>
      </> : <span className="able-MachineNote">No data</span>}
    </div>
  );
}
