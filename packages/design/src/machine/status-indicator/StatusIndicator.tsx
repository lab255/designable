'use client';

import { useMessages } from '../../react/messages/Messages';
import type { Strings } from '../../react/messages/catalogue';
import type { ComponentPropsWithRef } from 'react';
import { cx } from '../../react/shared';

const symbols = {
  running: 'M12 22a10 10 0 1 0 0-20 10 10 0 1 0 0 20z M10 8l6 4-6 4z',
  stopped: 'M3 3h18v18H3z M9 9h6v6H9z',
  fault: 'M8 2h8l6 6v8l-6 6H8l-6-6V8z M9 9l6 6m0-6-6 6',
  interlocked: 'M5 10h14v11H5z M8 10V7a4 4 0 1 1 8 0v3 M12 14v3',
  ready: 'M12 22a10 10 0 1 0 0-20 10 10 0 1 0 0 20z M7 12l3 3 7-7',
  offline: 'M12 2l10 10-10 10L2 12z M8 12h8',
};
export type MachineState = keyof typeof symbols;
export interface StatusIndicatorProps extends Omit<ComponentPropsWithRef<'span'>, 'children'> {
  strings?: Strings<'machineStatus'>;
  state: MachineState;
  label?: string;
}

/** A labelled state lamp. The outline and inner mark remain distinct without colour. */
export function StatusIndicator({ state, label, className, strings, ...rest }: StatusIndicatorProps) {
  const m = useMessages('machineStatus', strings);
  return (
    <span role="status" aria-atomic="true" aria-live="polite" {...rest} className={cx('able-StatusIndicator', className)} data-state={state}>
      <svg aria-hidden="true" viewBox="0 0 24 24"><path d={symbols[state]} /></svg>
      {label ?? m[state]}
    </span>
  );
}
