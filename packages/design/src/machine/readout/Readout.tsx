'use client';

import { useMessages } from '../../react/messages/Messages';
import type { Strings } from '../../react/messages/catalogue';
import { useMachineNumbers } from '../useMachineNumbers';
import { Icon } from '../../react/icon/Icon';
import { cx } from '../../react/shared';
import { Issue } from '../Signals';
import { measure, type Limits, type Measurement } from '../shared';

export interface ReadoutProps extends Measurement {
  strings?: Strings<'machineValue'>;
  limits?: Limits;
  setpoint?: number;
  trend?: 'rising' | 'steady' | 'falling';
}

/** A live process value. A stale sample remains visible, a failed sample loses its digits.
 * Set aria-live="off" on secondary channels in rapidly updating groups. */
export function Readout({ label, value, unit, precision, quality, priority, limits, trend, setpoint, className, strings, ...rest }: ReadoutProps) {
  const m = useMessages('machineValue', strings);
  const numbers = useMachineNumbers();
  const { issue, display, bad } = measure(value, quality, limits, precision);
  return (
    <div role="status" aria-live="polite" aria-atomic="true" aria-label={label} {...rest}
      className={cx('able-Readout able-MachineSignal', className)} data-priority={priority} data-issue={issue || undefined}>
      <div className="able-MachineRow able-MachineSignal-header">
        <span className="able-MachineLabel">{label}</span>
        <Issue messages={m} issue={issue} />
      </div>
      <div className="able-Readout-line">
        <bdi className="able-MachineValue" dir="ltr">{numbers.display(display)}</bdi>{' '}
        <span>{unit}</span>
        {trend && !bad && quality !== 'stale' &&
          <Icon name={trend === 'steady' ? 'arrow-right' : 'arrow-up-right'} label={m[trend]} data-trend={trend} />}
      </div>
      {(setpoint != null || limits) && <div className="able-MachineRow able-MachineNote">
        {setpoint != null && <span>{m.set(numbers.display(setpoint), unit)}</span>}
        {limits && <span>{m.limits(numbers.display(limits[0]), numbers.display(limits[1]))}</span>}
      </div>}
    </div>
  );
}
