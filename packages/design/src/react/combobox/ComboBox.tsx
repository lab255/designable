'use client';

import type { ReactNode } from 'react';
import {
  Button as AriaButton,
  ComboBox as AriaComboBox,
  Group as AriaGroup,
  Input as AriaInput,
  type ComboBoxProps as AriaComboBoxProps,
} from 'react-aria-components';
import { FieldFrame, type FieldProps } from '../field/Field';
import { Icon } from '../icon/Icon';
import { ListBox } from '../listbox/ListBox';
import { Popover } from '../popover/Popover';
import { rx, type Size } from '../shared';

export interface ComboBoxProps<T extends object> extends Omit<AriaComboBoxProps<T>, 'children'>, FieldProps {
  placeholder?: string;
  size?: Size;
  /** Content inside the field before the text: usually an icon. */
  prefix?: ReactNode;
  /** Shown in the list when nothing matches what was typed. */
  emptyState?: ReactNode;
  /** `ListBoxItem` elements, or a function that renders one from an item. */
  children?: ReactNode | ((item: T) => ReactNode);
}

/**
 * A text field that filters a list as you type, for choosing one option
 * from many. Arrow keys move through the matches, Enter chooses, Escape
 * closes the list and then clears the text.
 *
 * Leaving the field with text that matches nothing puts the last choice
 * back, unless `allowsCustomValue` lets people enter something new.
 */
export function ComboBox<T extends object>({
  label,
  description,
  errorMessage,
  necessityIndicator,
  placeholder,
  size = 'regular',
  prefix,
  emptyState = 'No matches',
  children,
  className,
  ...rest
}: ComboBoxProps<T>) {
  return (
    <AriaComboBox
      // With nothing to show, say so: a list that silently vanishes reads as a broken field.
      allowsEmptyCollection={!rest.allowsCustomValue}
      {...rest}
      className={rx('able-Field able-ComboBox', className)}
      data-size={size}
    >
      <FieldFrame label={label} description={description} errorMessage={errorMessage} necessityIndicator={necessityIndicator} isRequired={rest.isRequired}>
        <AriaGroup className="able-Field-control">
          {prefix != null && <span className="able-Field-adornment" data-slot="prefix">{prefix}</span>}
          <AriaInput className="able-Field-input" placeholder={placeholder} />
          <AriaButton className="able-Field-button able-ComboBox-button">
            <Icon name="chevron-down" />
          </AriaButton>
        </AriaGroup>
      </FieldFrame>
      <Popover offset={6} data-size={size}>
        <ListBox<T> emptyState={emptyState}>{children}</ListBox>
      </Popover>
    </AriaComboBox>
  );
}
