import { Icon } from '../../react/icon/Icon';
import { cx } from '../../react/shared';
import { Issue } from '../Signals';
import { measure, type Limits, type Measurement } from '../shared';

export interface ReadoutProps extends Measurement {
  limits?: Limits;
  setpoint?: number;
  trend?: 'rising' | 'steady' | 'falling';
}

/** A live process value. A stale sample remains visible, a failed sample loses its digits.
 * Set aria-live="off" on secondary channels in rapidly updating groups. */
export function Readout({ label, value, unit, precision, quality, priority, limits, trend, setpoint, className, ...rest }: ReadoutProps) {
  const { issue, display, bad } = measure(value, quality, limits, precision);
  return (
    <div role="status" aria-live="polite" aria-atomic="true" aria-label={label} {...rest}
      className={cx('able-Readout able-MachineSignal', className)} data-priority={priority} data-issue={issue || undefined}>
      <div className="able-MachineRow able-MachineSignal-header">
        <span className="able-MachineLabel">{label}</span>
        <Issue issue={issue} />
      </div>
      <div className="able-Readout-line">
        <bdi className="able-MachineValue" dir="ltr">{display}</bdi>{' '}
        <span>{unit}</span>
        {trend && !bad && quality !== 'stale' &&
          <Icon name={trend === 'steady' ? 'arrow-right' : 'arrow-up-right'} label={trend} data-trend={trend} />}
      </div>
      {(setpoint != null || limits) && <div className="able-MachineRow able-MachineNote">
        {setpoint != null && <span>Set <bdi>{setpoint} {unit}</bdi></span>}
        {limits && <span>Limits <bdi dir="ltr">{limits[0]} – {limits[1]}</bdi></span>}
      </div>}
    </div>
  );
}
