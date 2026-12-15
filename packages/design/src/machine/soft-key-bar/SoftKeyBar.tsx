'use client';

import { useMessages } from '../../react/messages/Messages';
import type { Strings } from '../../react/messages/catalogue';
import type { ComponentPropsWithRef } from 'react';
import { Button, Toolbar } from 'react-aria-components';
import { rx } from '../../react/shared';

export interface SoftKey {
  id: string;
  label: string;
  isDisabled?: boolean;
  onPress: () => void;
}
export interface SoftKeyBarProps extends Omit<ComponentPropsWithRef<typeof Toolbar>, 'children' | 'orientation'> {
  strings?: Strings<'softKeyBar'>;
  keys: readonly SoftKey[];
  current?: string;
}

/** Context-specific navigation and reversible commands. Tab to the bar, then use Left and Right to move. */
export function SoftKeyBar({ keys, current, className, strings, ...rest }: SoftKeyBarProps) {
  const m = useMessages('softKeyBar', strings);
  return (
    <Toolbar aria-label={m.label} {...rest} className={rx('able-SoftKeyBar', className)}>
      {keys.map(key => <Button key={key.id} className="able-MachineKey"
        aria-current={current === key.id ? 'page' : undefined} isDisabled={key.isDisabled} onPress={key.onPress}>
        {key.label}
      </Button>)}
    </Toolbar>
  );
}
