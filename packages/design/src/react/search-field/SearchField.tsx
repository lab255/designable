'use client';

import {
  Button as AriaButton,
  Input as AriaInput,
  SearchField as AriaSearchField,
  type SearchFieldProps as AriaSearchFieldProps,
} from 'react-aria-components';
import { FieldControl, FieldFrame, type FieldProps } from '../field/Field';
import { Icon } from '../icon/Icon';
import type { Strings } from '../messages/catalogue';
import { useMessages } from '../messages/Messages';
import { rx, type Size } from '../shared';

export interface SearchFieldProps extends Omit<AriaSearchFieldProps, 'children'>, FieldProps {
  placeholder?: string;
  size?: Size;
  /** The accessible name of the clear button. */
  clearLabel?: string;
  /** Replaces the field's built-in words. */
  strings?: Strings<'searchField'>;
}

/**
 * A text field for a search query. Enter submits (`onSubmit`), Escape
 * clears, and a clear button appears once there is something to clear.
 *
 * A search field needs a name even when the design has no room for a
 * label: pass `aria-label`.
 */
export function SearchField({
  label,
  description,
  errorMessage,
  necessityIndicator,
  descriptionDisplay,
  placeholder,
  size = 'regular',
  clearLabel,
  strings,
  className,
  ...rest
}: SearchFieldProps) {
  const m = useMessages('searchField', strings);
  return (
    <AriaSearchField {...rest} className={rx('able-Field able-SearchField', className)} data-size={size}>
      <FieldFrame label={label} description={description} errorMessage={errorMessage} necessityIndicator={necessityIndicator} descriptionDisplay={descriptionDisplay} isRequired={rest.isRequired}>
        <FieldControl>
          <span className="able-Field-adornment" data-slot="prefix"><Icon name="search" /></span>
          <AriaInput className="able-Field-input able-SearchField-input" placeholder={placeholder} />
          <AriaButton className="able-Field-button able-SearchField-clear" aria-label={clearLabel ?? m.clear}>
            <Icon name="close" size="small" />
          </AriaButton>
        </FieldControl>
      </FieldFrame>
    </AriaSearchField>
  );
}
