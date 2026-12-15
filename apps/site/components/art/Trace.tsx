import { now, share, tracePath } from '@/lib/trace';

/** Eight hours of one fridge against its limits, and where it is heading. One series, labelled directly. */
export function Trace() {
  const end = 78;
  return (
    <div className="tw-Trace">
      <div className="tw-Trace-plot">
        <span className="tw-Trace-band" style={{ insetBlockStart: `${share(8)}%`, blockSize: `${share(2) - share(8)}%` }} />
        <span className="tw-Trace-limit" style={{ insetBlockStart: `${share(8)}%` }}><b>8 °C limit</b></span>
        <span className="tw-Trace-limit" data-edge="low" style={{ insetBlockStart: `${share(2)}%` }}><b>2 °C</b></span>
        <svg viewBox="0 0 600 240" preserveAspectRatio="none" focusable="false">
          <path className="tw-Trace-line" d={tracePath(600, 240, end / 100)} />
          <path className="tw-Trace-ahead" d={`M${6 * end} ${2.4 * share(now)} L588 ${2.4 * share(8)}`} />
        </svg>
        <i className="tw-Trace-now" style={{ insetInlineStart: `${end}%`, insetBlockStart: `${share(now)}%` }} />
      </div>
      <div className="tw-Trace-axis"><span>06:00</span><span>08:00</span><span>10:00</span><span>12:00</span><span>Now</span><span>14:52</span></div>
    </div>
  );
}
