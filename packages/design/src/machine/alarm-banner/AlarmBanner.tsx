'use client';

import { AlarmControls } from './AlarmControls';
import { cx } from '../../react/shared';
import { PriorityMark } from '../Signals';
import { title, type AlarmPriority, type PanelProps } from '../shared';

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
  alarm: Alarm;
}

/** A single annunciation. Only the message interrupts speech. Acknowledging never clears the fault.
 * Supply updates from the alarm service and use a unique id for each occurrence. */
export function AlarmBanner({ alarm, onAcknowledge, onShelve, onUnshelve, shelfMinutes = 10,
  isDisabled, className, ...rest }: AlarmBannerProps) {
  const { source, time, message, priority, acknowledged, shelvedUntil } = alarm;
  const active = !acknowledged && !shelvedUntil;
  return (
    <div role="group" aria-label={source} {...rest} className={cx('able-AlarmBanner able-MachineSignal', className)}
      data-priority={priority} data-unacked={active || undefined} data-shelved={shelvedUntil || undefined}>
      <div role={active ? 'alert' : 'status'} aria-atomic="true" className="able-AlarmBanner-text">
        <div className="able-MachineRow">
          <span className="able-AlarmBanner-priority">
            <PriorityMark priority={priority} filled={active} />
            {title(priority)}
          </span>
          <span className="able-MachineNote">{time}</span>
        </div>
        <strong>{message}</strong>
        <span className="able-MachineNote" data-shelf-slot={source + ' · Unacknowledged' +
          (onShelve || onUnshelve || shelvedUntil ? ' · Shelved until 00:00:00' : '')}><span>{source} · {acknowledged ? 'Acknowledged' : 'Unacknowledged'}
          {shelvedUntil && ' · Shelved until ' + shelvedUntil}</span></span>
      </div>
      <AlarmControls alarm={alarm} {...{ onAcknowledge, onShelve, onUnshelve, shelfMinutes, isDisabled }} />
    </div>
  );
}
