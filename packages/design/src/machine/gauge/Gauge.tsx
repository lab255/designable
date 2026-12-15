'use client';

import { useMessages } from '../../react/messages/Messages';
import type { Strings } from '../../react/messages/catalogue';
import { useMachineNumbers } from '../useMachineNumbers';
import { Issue } from '../Signals';
import { cx } from '../../react/shared';
import { measure, scale, type Limits, type Measurement } from '../shared';

export interface GaugeProps extends Measurement {
  strings?: Strings<'machineValue'>;
  variant?: 'linear' | 'radial';
  min: number;
  max: number;
  normal?: Limits;
  setpoint?: number;
}

// A 210° sweep, starting just below nine o'clock.
function point(t: number, r: number) {
  const a = (165 + 210 * t) * Math.PI / 180;
  return [110 + r * Math.cos(a), 108 + r * Math.sin(a)].join(' ');
}
function arc(a: number, b: number, r: number) {
  return 'M' + point(a, r) + ' A' + r + ' ' + r + ' 0 ' + (b - a > 180 / 210 ? 1 : 0) + ' 1 ' + point(b, r);
}

/** A calibrated bar or dial. The tinted track marks the normal band and the cross stroke marks the setpoint. */
export function Gauge({ label, value, unit, precision, quality, priority, min, max, normal, setpoint,
  variant = 'linear', className, strings, ...rest }: GaugeProps) {
  const m = useMessages('machineValue', strings);
  const numbers = useMachineNumbers();
  const valid = Number.isFinite(max - min) && min < max;
  const { issue, display, bad } = measure(valid ? value : null, quality, normal ?? [min, max], precision);
  const fraction = scale(min, max);
  const v = bad ? 0 : fraction(value!);
  const target = setpoint == null ? null : fraction(setpoint);
  const low = normal ? fraction(normal[0]) : 0;
  const high = normal ? fraction(normal[1]) : 1;
  const radial = variant === 'radial';
  const segment = (a: number, b: number) => radial ? arc(a, b, 88) : 'M' + a * 100 + ' 15H' + b * 100;
  const above = issue === 'aboveLimit';
  const below = issue === 'belowLimit';
  const edge = target != null && (target < 0.28 || target > 0.72);
  return (
    <div role="status" aria-label={label} aria-live="polite" aria-atomic="true" {...rest}
      className={cx('able-Gauge able-MachineSignal', className)} data-variant={variant}
      data-priority={priority} data-issue={issue || undefined}>
      <div className="able-MachineRow able-MachineSignal-header">
        <span className="able-MachineLabel">{label}</span>
        <Issue messages={m} issue={valid ? issue : 'invalidScale'} />
      </div>
      <div className="able-Gauge-face">
        <div className="able-Gauge-value"><bdi className="able-MachineValue" dir="ltr">{numbers.display(display)}</bdi> <span>{unit}</span></div>
        {valid && <svg className="able-Gauge-drawing" aria-hidden="true"
          viewBox={radial ? '0 0 220 140' : '0 0 100 30'} preserveAspectRatio={radial ? 'xMidYMid meet' : 'none'}>
          <path className="able-Gauge-track" d={segment(0, 1)} />
          {normal && <path className="able-Gauge-band" d={segment(low, high)} />}
          {!bad && <path className="able-Gauge-fill" d={segment(0, v)} />}
          {(above || below) && <path className="able-Gauge-excursion"
            d={above ? segment(high, v) : segment(v, low)} />}
          {target != null && <g className="able-Gauge-target">
            {['outline', 'mark'].map(layer => <path key={layer}
              d={radial ? 'M' + point(target, 74) + 'L' + point(target, 102) : 'M' + target * 100 + ' 1V29'} />)}
          </g>}
        </svg>}
      </div>
      <div className="able-Gauge-scale able-MachineNote" dir="ltr" data-edge={!radial && edge || undefined}>
        <span>{numbers.display(min)}</span>
        {valid && target != null && <span className="able-Gauge-set"
          style={{ insetInlineStart: radial ? '50%' : 'clamp(3ch, ' + target * 100 + '%, 100% - 3ch)' }}>{m.set(numbers.display(setpoint!))}</span>}
        <span>{numbers.display(max)}</span>
      </div>
      {normal && <span className="able-MachineNote">{m.normal(numbers.display(normal[0]), numbers.display(normal[1]), unit)}</span>}
    </div>
  );
}
