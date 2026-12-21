'use client';

import { FieldGhost } from '../field/FieldGhost';

import type { ReactNode } from 'react';
import {
  Button as AriaButton,
  Select as AriaSelect,
  SelectValue as AriaSelectValue,
  type SelectProps as AriaSelectProps,
} from 'react-aria-components';
import { FieldFrame, type FieldProps } from '../field/Field';
import { Icon } from '../icon/Icon';
import { ListBox } from '../listbox/ListBox';
import { Popover } from '../popover/Popover';
import { useOverlayPressStart } from '../provider/OverlayContainer';
import { rx, type Size } from '../shared';

export interface SelectProps<T extends object, M extends 'single' | 'multiple' = 'single'>
  extends Omit<AriaSelectProps<T, M>, 'children'>,
    FieldProps {
  /** Paint this text over the current value without changing it. */
  ghostValue?: string;
  size?: Size;
  /** Options as data. Pair with a function child that renders one `ListBoxItem` per item. */
  items?: Iterable<T>;
  /** `ListBoxItem` elements, or a function that renders one from an item. */
  children?: ReactNode | ((item: T) => ReactNode);
}

/**
 * One choice from a list that is too long to show at once. The field shows
 * the current choice; pressing it, or Space, Enter or an arrow key, opens
 * the list. Typing a few letters jumps to a match, open or closed.
 *
 * For five options or fewer, prefer a RadioGroup or SegmentedControl so
 * nothing is hidden. When people will want to type to filter, use a ComboBox.
 */
export function Select<T extends object, M extends 'single' | 'multiple' = 'single'>({
  ghostValue,
  label,
  description,
  errorMessage,
  necessityIndicator,
  descriptionDisplay,
  size = 'regular',
  items,
  children,
  className,
  ...rest
}: SelectProps<T, M>) {
  return (
    <AriaSelect {...rest} className={rx('able-Field able-Select', className)} data-size={size}>
      <FieldFrame label={label} description={description} errorMessage={errorMessage} necessityIndicator={necessityIndicator} descriptionDisplay={descriptionDisplay} isRequired={rest.isRequired}>
        <AriaButton onPressStart={useOverlayPressStart()} className="able-Field-control able-Select-trigger">
          <AriaSelectValue className="able-Select-value" />
          <span className="able-Field-indicator" aria-hidden="true"><Icon name="chevron-expand" /></span>
          {ghostValue != null && <FieldGhost value={ghostValue} />}
        </AriaButton>
      </FieldFrame>
      <Popover offset={6} data-size={size}>
        <ListBox items={items}>{children}</ListBox>
      </Popover>
    </AriaSelect>
  );
}

Select.ghostValue = 'text' as const;
