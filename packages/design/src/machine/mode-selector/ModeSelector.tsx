'use client';

import type { ComponentPropsWithRef } from 'react';
import { Icon } from '../../react/icon/Icon';
import { Label, Radio, RadioGroup, Text } from 'react-aria-components';
import { rx } from '../../react/shared';
import { title, type Mode } from '../shared';

export interface ModeSelectorProps extends Omit<ComponentPropsWithRef<typeof RadioGroup>,
  'children' | 'orientation' | 'value' | 'defaultValue' | 'onChange'> {
  label?: string;
  value?: Mode;
  defaultValue?: Mode;
  onChange?: (mode: Mode) => void;
  disabledReason?: string;
  disabledModes?: readonly Mode[];
}

/** Choose a proposed operating mode with the arrow keys. Confirm consequential changes separately. */
export function ModeSelector({ label = 'Mode', disabledModes, disabledReason, onChange, className, ...rest }: ModeSelectorProps) {
  return (
    <RadioGroup {...rest} className={rx('able-ModeSelector', className)} orientation="horizontal"
      onChange={value => onChange?.(value as Mode)}>
      <Label className="able-MachineLabel">{label}</Label>
      <div className="able-ModeSelector-rail">
        {(['off', 'manual', 'auto'] as const).map(mode =>
          <Radio key={mode} value={mode} className="able-MachineKey" isDisabled={disabledModes?.includes(mode)}>
            {({ isSelected, isDisabled }) => <>
              {title(mode)}
              {isSelected && <Icon name={isDisabled ? 'lock' : 'check'} size="small" />}
            </>}
          </Radio>)}
      </div>
      {(rest.isDisabled || !!disabledModes?.length) && <Text slot="description" className="able-MachineNote">
        <Icon name="lock" /> {disabledReason ?? (rest.isDisabled ? 'Mode changes are locked' :
          disabledModes?.map(title).join(', ') + ' unavailable')}
      </Text>}
    </RadioGroup>
  );
}
