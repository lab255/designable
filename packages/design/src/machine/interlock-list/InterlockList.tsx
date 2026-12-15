'use client';

import { useMessages } from '../../react/messages/Messages';
import type { Strings } from '../../react/messages/catalogue';
import { useLocale } from 'react-aria-components';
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
  strings?: Strings<'interlockList'>;
  items: readonly Permissive[];
  label?: string;
}

/** Displays permissive feedback from the controller. Unknown inputs are explicitly unresolved. */
export function InterlockList({ items, label, className, strings, ...rest }: InterlockListProps) {
  const m = useMessages('interlockList', strings);
  const { locale } = useLocale();
  const met = items.filter(item => item.state === 'met').length;
  return (
    <div role="group" aria-label={label ?? m.label} {...rest} className={cx('able-InterlockList able-MachinePanel', className)}>
      <div className="able-MachineRow">
        <span className="able-MachineLabel">{label ?? m.label}</span>
        <span className="able-MachineNote" role="status">{items.length ? m.summary(met, items.length, locale) : m.noFeedback}</span>
      </div>
      {!items.length && <div className="able-MachineNote"><Icon name="offline" /> {m.waiting}</div>}
      <ul role="list" aria-live="polite">
        {items.map(item => <li key={item.id} className="able-MachineRow">
          <div>{item.label}{item.detail && <div className="able-MachineNote">{item.detail}</div>}</div>
          {item.state === 'met' ? <span><Icon name="check" /> {m.met}</span>
            : item.state === 'blocked' ? <span className="able-MachineWarning"><Icon name="warning" /> {m.blocked}</span>
            : <span className="able-MachineNote"><Icon name="offline" /> {m.unknown}</span>}
        </li>)}
      </ul>
    </div>
  );
}
