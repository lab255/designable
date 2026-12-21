/** Plot coordinates are fractions measured from the left and top edges. */
export interface ChartOverlay {
  start: number;
  end: number;
  x(index: number, series?: number): number;
  y(value: number): number;
  /** A dashed reference line. Values outside the scale stay labelled at its nearest edge. */
  line(value: number, label?: string): React.ReactNode;
}

export function chartOverlay(start: number, end: number, x: ChartOverlay['x'],
  ordinate: (value: number) => number, low: number, high: number, format: (value: number) => string): ChartOverlay {
  const y = (v: number) => ordinate(Math.min(high, Math.max(low, v))) / 100;
  return {
    start, end, x, y,
    line(value, label) {
      if (!Number.isFinite(value)) return null;
      const text = format(value);
      const position = y(value);
      return <span key={value} role="img" aria-label={label ? label + ' · ' + text : text}
        className="able-ChartOverlay-line" style={{ insetBlockStart: position * 100 + '%' }}>
        <span data-below={position < .5 || undefined}>{text}</span>
      </span>;
    },
  };
}
