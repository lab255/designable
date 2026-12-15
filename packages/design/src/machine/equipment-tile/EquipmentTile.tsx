'use client';

import { useMessages } from '../../react/messages/Messages';
import type { Strings } from '../../react/messages/catalogue';
import type { ReactNode } from 'react';
import { cx } from '../../react/shared';
import type { Mode, PanelProps } from '../shared';
import { PriorityMark } from '../Signals';
import { StatusIndicator, type MachineState } from '../status-indicator/StatusIndicator';

// Static mimic symbols. A running machine does not need a spinning rotor.
const symbols = {
  pump: 'M7 26a15 15 0 1 0 30 0 15 15 0 1 0-30 0 M22 11h21v9h-7 M8 44h28M16 20l13 6-13 6z',
  valve: 'M4 16l40 20V16L4 36z M24 26V8M16 8h16',
  motor: 'M4 24a20 20 0 1 0 40 0 20 20 0 1 0-40 0 M15 32V16l9 12 9-12v16',
  heater: 'M4 10h40v28H4z M4 24h7l4-8 6 16 6-16 6 16 4-8h7',
};
export interface EquipmentTileProps extends PanelProps {
  strings?: Strings<'machineStatus'>;
  kind: keyof typeof symbols;
  label: string;
  tag: string;
  state: MachineState;
  mode: Mode;
  /** Optional process reading or maintenance note. */
  children?: ReactNode;
}

/** An asset in a process overview. State and mode are independent so a fault never masks manual control. */
export function EquipmentTile({ kind, label, tag, state, mode, children, className, strings, ...rest }: EquipmentTileProps) {
  const m = useMessages('machineStatus', strings);
  const priority = state === 'fault' ? 'high' : state === 'interlocked' ? 'medium' : undefined;
  return (
    <div role="group" data-state={state} data-priority={priority} aria-label={tag + ' ' + label} {...rest} className={cx('able-EquipmentTile able-MachinePanel able-MachineSignal', className)}>
      <div className="able-MachineRow">
        <span className="able-MachineLabel">{tag}</span>
        <span className="able-EquipmentTile-mode" data-mode={mode}>{m[mode]}</span>
      </div>
      <div className="able-EquipmentTile-asset">
        <div className="able-EquipmentTile-symbol">
          <svg viewBox="0 0 48 48" role="img" aria-label={m[kind]}><path d={symbols[kind]} /></svg>
          {priority && <PriorityMark priority={priority} filled />}
        </div>
        <div><strong>{label}</strong><StatusIndicator strings={strings} state={state} /></div>
      </div>
      {children}
    </div>
  );
}
