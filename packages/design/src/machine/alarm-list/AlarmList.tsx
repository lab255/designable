'use client';

import { useMessages } from '../../react/messages/Messages';
import type { MessageCatalogue, Strings } from '../../react/messages/catalogue';
import { useRef, useState } from 'react';
import { Button, useLocale } from 'react-aria-components';
import { Icon } from '../../react/icon/Icon';
import { StableLabel } from '../../react/layout/StableLabel';
import { cx } from '../../react/shared';
import type { AlarmActions, Alarm } from '../alarm-banner/AlarmBanner';
import { AlarmControls } from '../alarm-banner/AlarmControls';
import { PriorityMark } from '../Signals';
import type { PanelProps } from '../shared';

export interface AlarmListProps extends PanelProps, AlarmActions {
  strings?: Strings<'machineAlarm'>;
  /** Most recent first. The service owns time order across dates and shifts. */
  alarms: readonly Alarm[];
  /** The last return to normal, if known. */
  clearSince?: string;
}

const priorities = ['high', 'medium', 'low'] as const;

function AlarmRow({ messages: m, alarm, open, toggle, actions }: {
  messages: MessageCatalogue['machineAlarm']; alarm: Alarm; open: boolean; toggle: () => void; actions: AlarmActions;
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
        <span className="able-AlarmList-priority"><PriorityMark priority={priority} filled={active} /> {m[priority]}</span>
        <span className="able-AlarmList-time">{time}</span>
        <span className="able-AlarmList-tag">{source}</span>
        <strong>{message}</strong>
        <span className="able-MachineNote">{shelvedUntil ? m.shelvedUntil(shelvedUntil) :
          <StableLabel alternate={acknowledged ? m.unacknowledged : m.acknowledged}>
            {acknowledged ? m.acknowledged : m.unacknowledged}
          </StableLabel>}</span>
      </div>
      {canAct && <Button ref={key} className="able-MachineKey" data-variant="quiet" aria-expanded={open}
        aria-label={m.actions(source, message)} onPress={toggle}>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} />
      </Button>}
      {canAct && open && <AlarmControls messages={m} alarm={alarm} {...actions} />}
    </li>
  );
}

/** Scan by priority or arrival order. Open a row with Enter for acknowledgement or timed shelving.
 * Escape returns to that row. New events never move focus to another occurrence. */
export function AlarmList({ alarms, clearSince, className, onAcknowledge, onShelve, onUnshelve,
  shelfMinutes, isDisabled, strings, ...rest }: AlarmListProps) {
  const m = useMessages('machineAlarm', strings);
  const { locale } = useLocale();
  const [selected, setSelected] = useState<string>();
  const [byPriority, setByPriority] = useState(true);
  const actions = { onAcknowledge, onShelve, onUnshelve, shelfMinutes, isDisabled };
  const rows = byPriority ? [...alarms].sort((a, b) => priorities.indexOf(a.priority) - priorities.indexOf(b.priority)) : alarms;
  return (
    <div role="group" aria-label={m.alarms} {...rest} className={cx('able-AlarmList able-MachinePanel', className)}>
      {alarms.length ? <>
        <div className="able-MachineRow">
          <div className="able-MachineRow">
            {priorities.map(priority => {
              const count = alarms.filter(row => row.priority === priority && !row.shelvedUntil).length;
              return <span key={priority} className="able-AlarmList-count able-MachineSignal" data-priority={priority}
                data-empty={!count || undefined}>{m[priority]} <strong>{count.toLocaleString(locale, { useGrouping: false })}</strong></span>;
            })}
          </div>
          {isDisabled && <span className="able-MachineNote"><Icon name="lock" /> {m.viewOnly}</span>}
          <Button className="able-MachineKey" data-variant="quiet" onPress={() => setByPriority(!byPriority)}>
            {byPriority ? m.sortTime : m.sortPriority} <Icon name="chevron-expand" />
          </Button>
        </div>
        <ol role="list">
          {rows.map(alarm => <AlarmRow messages={m} key={alarm.id} alarm={alarm} actions={actions} open={selected === alarm.id}
            toggle={() => setSelected(selected === alarm.id ? undefined : alarm.id)} />)}
        </ol>
      </> : <div role="status" className="able-AlarmList-empty">
        <Icon name="success" size="large" /> {m.clear(clearSince)}
      </div>}
    </div>
  );
}
