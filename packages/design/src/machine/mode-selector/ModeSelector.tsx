'use client';

import { useMessages } from '../../react/messages/Messages';
import type { Strings } from '../../react/messages/catalogue';
import type { ComponentPropsWithRef } from 'react';
import { Icon } from '../../react/icon/Icon';
import { Label, Radio, RadioGroup, Text } from 'react-aria-components';
import { rx } from '../../react/shared';
import type { Mode } from '../shared';

export interface ModeSelectorProps extends Omit<ComponentPropsWithRef<typeof RadioGroup>,
  'children' | 'orientation' | 'value' | 'defaultValue' | 'onChange'> {
  strings?: Strings<'machineStatus'>;
  label?: string;
  value?: Mode;
  defaultValue?: Mode;
  onChange?: (mode: Mode) => void;
  disabledReason?: string;
  disabledModes?: readonly Mode[];
}

/** Choose a proposed operating mode with the arrow keys. Confirm consequential changes separately. */
export function ModeSelector({ label, disabledModes, disabledReason, onChange, className, strings, ...rest }: ModeSelectorProps) {
  const m = useMessages('machineStatus', strings);
  return (
    <RadioGroup {...rest} className={rx('able-ModeSelector', className)} orientation="horizontal"
      onChange={value => onChange?.(value as Mode)}>
      <Label className="able-MachineLabel">{label ?? m.mode}</Label>
      <div className="able-ModeSelector-rail">
        {(['off', 'manual', 'auto'] as const).map(mode =>
          <Radio key={mode} value={mode} className="able-MachineKey" isDisabled={disabledModes?.includes(mode)}>
            {({ isSelected, isDisabled }) => <>
              {m[mode]}
              {isSelected && <Icon name={isDisabled ? 'lock' : 'check'} size="small" />}
            </>}
          </Radio>)}
      </div>
      {(rest.isDisabled || !!disabledModes?.length) && <Text slot="description" className="able-MachineNote">
        <Icon name="lock" /> {disabledReason ?? (rest.isDisabled ? m.locked :
          m.unavailable((disabledModes ?? []).map(mode => m[mode])))}
      </Text>}
    </RadioGroup>
  );
}
