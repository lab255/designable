import { Icon } from '../../react/icon/Icon';
import { cx } from '../../react/shared';
import type { PanelProps } from '../shared';

export interface Permissive {
  id: string;
  label: string;
  state: 'met' | 'blocked' | 'unknown';
  detail?: string;
}
export interface InterlockListProps extends PanelProps {
  items: readonly Permissive[];
  label?: string;
}

/** Displays permissive feedback from the controller. Unknown inputs are explicitly unresolved. */
export function InterlockList({ items, label = 'Start permissives', className, ...rest }: InterlockListProps) {
  const met = items.filter(item => item.state === 'met').length;
  return (
    <div role="group" aria-label={label} {...rest} className={cx('able-InterlockList able-MachinePanel', className)}>
      <div className="able-MachineRow">
        <span className="able-MachineLabel">{label}</span>
        <span className="able-MachineNote" role="status">{items.length ? met + ' of ' + items.length + ' met' : 'No feedback'}</span>
      </div>
      {!items.length && <div className="able-MachineNote"><Icon name="offline" /> Waiting for controller feedback</div>}
      <ul role="list" aria-live="polite">
        {items.map(item => <li key={item.id} className="able-MachineRow">
          <div>{item.label}{item.detail && <div className="able-MachineNote">{item.detail}</div>}</div>
          {item.state === 'met' ? <span><Icon name="check" /> Met</span>
            : item.state === 'blocked' ? <span className="able-MachineWarning"><Icon name="warning" /> Blocked</span>
            : <span className="able-MachineNote"><Icon name="offline" /> Unknown</span>}
        </li>)}
      </ul>
    </div>
  );
}
