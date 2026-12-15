import { Issue } from '../Signals';
import { cx } from '../../react/shared';
import { measure, scale, type Measurement, type Limits } from '../shared';

export interface TankLevelProps extends Measurement {
  capacity: number;
  limits?: Limits;
}

/** A vessel with calibrated fill and optional low and high marks. Overfill retains the actual reading. */
export function TankLevel({ label, unit, value, precision, quality, priority, capacity, limits, className, ...rest }: TankLevelProps) {
  const valid = capacity > 0 && Number.isFinite(capacity);
  const { display, issue, bad } = measure(valid ? value : null, quality, limits ?? [0, capacity], precision);
  const level = scale(0, capacity);
  return (
    <div role="status" aria-label={label} aria-live="polite" aria-atomic="true" {...rest}
      className={cx('able-TankLevel able-MachineSignal', className)} data-priority={priority} data-issue={issue || undefined}>
      <div className="able-TankLevel-scale" aria-hidden="true">
        <div className="able-TankLevel-vessel">
          {!bad && <div className="able-TankLevel-liquid" style={{ blockSize: level(value!) * 100 + '%' }} />}
        </div>
        {valid && limits && <div className="able-TankLevel-ticks able-MachineNote">
          {limits.map((v, i) => <span key={i} style={{ insetBlockEnd: level(v) * 100 + '%' }}>{v}</span>)}
        </div>}
      </div>
      <div>
        <span className="able-MachineLabel">{label}</span>
        <div><strong className="able-MachineValue">{display}</strong> <span className="able-TankLevel-unit">{unit}</span></div>
        <div className="able-MachineNote">Capacity {capacity} {unit}</div>
        {limits && <div className="able-visually-hidden">Limits {limits[0]} – {limits[1]}</div>}
        <Issue issue={valid ? issue : 'Invalid capacity'} />
      </div>
    </div>
  );
}
