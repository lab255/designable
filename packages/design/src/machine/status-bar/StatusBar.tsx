'use client';

import { useMessages } from '../../react/messages/Messages';
import type { Strings } from '../../react/messages/catalogue';
import { useEffect, useState } from 'react';
import { Icon } from '../../react/icon/Icon';
import { cx } from '../../react/shared';
import type { Mode, PanelProps } from '../shared';
import { StatusIndicator, type MachineState } from '../status-indicator/StatusIndicator';

export interface StatusBarProps extends PanelProps {
  strings?: Strings<'machineStatus'>;
  machine: string;
  state: MachineState;
  /** Omit mode and operator on public, single-task kiosks. */
  mode?: Mode;
  user?: string;
  /** Clock text supplied by the controller. */
  clock: string;
  connected: boolean;
  /** Last verified timestamp, especially when mounting offline. */
  lastData?: string;
}

/** Machine identity and link health. On disconnect, the last verified time replaces the running clock. */
export function StatusBar({ machine, state, mode, user, clock, connected, lastData, className, strings, ...rest }: StatusBarProps) {
  const m = useMessages('machineStatus', strings);
  const [sample, setSample] = useState(connected ? clock : undefined);
  useEffect(() => { if (connected) setSample(clock); }, [clock, connected]);
  return (
    <div role="group" aria-label={m.status} {...rest} className={cx('able-StatusBar', className)}>
      <div className="able-MachineRow">
        <strong>{machine}</strong>
        {connected ? <>
          <StatusIndicator strings={strings} state={state} />
          {mode && <span className="able-MachineLabel">{m[mode]}</span>}
        </> : <span role="status" className="able-StatusBar-link"><Icon name="offline" /> {m.disconnected}</span>}
      </div>
      <div className="able-MachineRow able-MachineNote">
        {user && <span className="able-StatusBar-user">
          <Icon name="user" label={m.operator} /> <span>{user}</span>
        </span>}
        {connected ? <>
          <span className="able-StatusBar-link">
            <svg aria-hidden="true" viewBox="0 0 20 16"><path d="M3 14v-4M8 14V7m5 7V4m5 10V1" /></svg>
            <span>{m.connected}</span>
          </span>
          <span className="able-StatusBar-time">{clock}</span>
        </> : <span className="able-StatusBar-last">{m.lastData(lastData ?? sample)}</span>}
      </div>
    </div>
  );
}
