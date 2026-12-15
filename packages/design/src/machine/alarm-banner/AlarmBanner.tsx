'use client';

import { useMessages } from '../../react/messages/Messages';
import type { Strings } from '../../react/messages/catalogue';
import { AlarmControls } from './AlarmControls';
import { cx } from '../../react/shared';
import { PriorityMark } from '../Signals';
import type { AlarmPriority, PanelProps } from '../shared';

export interface Alarm {
  id: string;
  priority: AlarmPriority;
  time: string;
  source: string;
  message: string;
  acknowledged?: boolean;
  /** Display time of automatic return. The alarm service owns expiry. */
  shelvedUntil?: string;
}

export interface AlarmActions {
  onAcknowledge?: (id: string) => void;
  /** Request a timed shelf. Omit to prohibit shelving. */
  onShelve?: (id: string, minutes: number) => void;
  shelfMinutes?: number;
  onUnshelve?: (id: string) => void;
  isDisabled?: boolean;
}
export interface AlarmBannerProps extends PanelProps, AlarmActions {
  strings?: Strings<'machineAlarm'>;
  alarm: Alarm;
}

/** A single annunciation. Only the message interrupts speech. Acknowledging never clears the fault.
 * Supply updates from the alarm service and use a unique id for each occurrence. */
export function AlarmBanner({ alarm, onAcknowledge, onShelve, onUnshelve, shelfMinutes = 10,
  isDisabled, className, strings, ...rest }: AlarmBannerProps) {
  const m = useMessages('machineAlarm', strings);
  const { source, time, message, priority, acknowledged, shelvedUntil } = alarm;
  const active = !acknowledged && !shelvedUntil;
  return (
    <div role="group" aria-label={source} {...rest} className={cx('able-AlarmBanner able-MachineSignal', className)}
      data-priority={priority} data-unacked={active || undefined} data-shelved={shelvedUntil || undefined}>
      <div role={active ? 'alert' : 'status'} aria-atomic="true" className="able-AlarmBanner-text">
        <div className="able-MachineRow">
          <span className="able-AlarmBanner-priority">
            <PriorityMark priority={priority} filled={active} />
            {m[priority]}
          </span>
          <span className="able-MachineNote">{time}</span>
        </div>
        <strong>{message}</strong>
        <span className="able-MachineNote" data-shelf-slot={m.status(source, m.unacknowledged,
          onShelve || onUnshelve || shelvedUntil ? m.shelvedUntil('00:00:00') : undefined)}>
          <span>{m.status(source, acknowledged ? m.acknowledged : m.unacknowledged,
            shelvedUntil ? m.shelvedUntil(shelvedUntil) : undefined)}</span>
        </span>
      </div>
      <AlarmControls messages={m} alarm={alarm} {...{ onAcknowledge, onShelve, onUnshelve, shelfMinutes, isDisabled }} />
    </div>
  );
}
