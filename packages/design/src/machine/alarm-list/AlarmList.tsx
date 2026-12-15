'use client';

import { useRef, useState } from 'react';
import { Button } from 'react-aria-components';
import { Icon } from '../../react/icon/Icon';
import { cx } from '../../react/shared';
import type { AlarmActions, Alarm } from '../alarm-banner/AlarmBanner';
import { AlarmControls } from '../alarm-banner/AlarmControls';
import { PriorityMark } from '../Signals';
import { title, type PanelProps } from '../shared';

export interface AlarmListProps extends PanelProps, AlarmActions {
  /** Most recent first. The service owns time order across dates and shifts. */
  alarms: readonly Alarm[];
  /** The last return to normal, if known. */
  clearSince?: string;
}

const priorities = ['high', 'medium', 'low'] as const;

function AlarmRow({ alarm, open, toggle, actions }: {
  alarm: Alarm; open: boolean; toggle: () => void; actions: AlarmActions;
}) {
  const key = useRef<HTMLButtonElement>(null);
  const { source, time, message, priority, acknowledged, shelvedUntil } = alarm;
  const active = !acknowledged && !shelvedUntil;
  const canAct = !actions.isDisabled && (actions.onAcknowledge || (shelvedUntil ? actions.onUnshelve : actions.onShelve));
  return (
    <li className="able-AlarmList-row able-MachineSignal" data-priority={priority} data-shelved={shelvedUntil}
      data-unacked={active || undefined} data-open={open || undefined}
      onKeyDown={event => {
        if (open && event.key === 'Escape') {
          event.stopPropagation();
          key.current?.focus();
          toggle();
        }
      }}>
      <div role={active ? 'alert' : 'status'} aria-atomic="true" className="able-AlarmList-reading">
        <span className="able-AlarmList-priority"><PriorityMark priority={priority} filled={active} /> {title(priority)}</span>
        <span className="able-AlarmList-time">{time}</span>
        <span className="able-AlarmList-tag">{source}</span>
        <strong>{message}</strong>
        <span className="able-MachineNote">{shelvedUntil ? 'Shelved until ' + shelvedUntil :
          acknowledged ? 'Acknowledged' : 'Unacknowledged'}</span>
      </div>
      {canAct && <Button ref={key} className="able-MachineKey" data-variant="quiet" aria-expanded={open}
        aria-label={'Actions for ' + source + ' ' + message} onPress={toggle}>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} />
      </Button>}
      {canAct && open && <AlarmControls alarm={alarm} {...actions} />}
    </li>
  );
}

/** Scan by priority or arrival order. Open a row with Enter for acknowledgement or timed shelving.
 * Escape returns to that row. New events never move focus to another occurrence. */
export function AlarmList({ alarms, clearSince, className, onAcknowledge, onShelve, onUnshelve,
  shelfMinutes, isDisabled, ...rest }: AlarmListProps) {
  const [selected, setSelected] = useState<string>();
  const [byPriority, setByPriority] = useState(true);
  const actions = { onAcknowledge, onShelve, onUnshelve, shelfMinutes, isDisabled };
  const rows = byPriority ? [...alarms].sort((a, b) => priorities.indexOf(a.priority) - priorities.indexOf(b.priority)) : alarms;
  return (
    <div role="group" aria-label="Alarms" {...rest} className={cx('able-AlarmList able-MachinePanel', className)}>
      {alarms.length ? <>
        <div className="able-MachineRow">
          <div className="able-MachineRow">
            {priorities.map(priority => {
              const count = alarms.filter(row => row.priority === priority && !row.shelvedUntil).length;
              return <span key={priority} className="able-AlarmList-count able-MachineSignal" data-priority={priority}
                data-empty={!count || undefined}>{title(priority)} <strong>{count}</strong></span>;
            })}
          </div>
          {isDisabled && <span className="able-MachineNote"><Icon name="lock" /> View only</span>}
          <Button className="able-MachineKey" data-variant="quiet" onPress={() => setByPriority(!byPriority)}>
            Sort by {byPriority ? 'time' : 'priority'} <Icon name="chevron-expand" />
          </Button>
        </div>
        <ol role="list">
          {rows.map(alarm => <AlarmRow key={alarm.id} alarm={alarm} actions={actions} open={selected === alarm.id}
            toggle={() => setSelected(selected === alarm.id ? undefined : alarm.id)} />)}
        </ol>
      </> : <div role="status" className="able-AlarmList-empty">
        <Icon name="success" size="large" /> No active alarms{clearSince && ' since ' + clearSince}
      </div>}
    </div>
  );
}
