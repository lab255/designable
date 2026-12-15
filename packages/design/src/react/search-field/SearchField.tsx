'use client';

import {
  Button as AriaButton,
  Group as AriaGroup,
  Input as AriaInput,
  SearchField as AriaSearchField,
  type SearchFieldProps as AriaSearchFieldProps,
} from 'react-aria-components';
import { FieldFrame, type FieldProps } from '../field/Field';
import { Icon } from '../icon/Icon';
import { rx, type Size } from '../shared';

export interface SearchFieldProps extends Omit<AriaSearchFieldProps, 'children'>, FieldProps {
  placeholder?: string;
  size?: Size;
  /** The accessible name of the clear button. */
  clearLabel?: string;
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
  placeholder,
  size = 'regular',
  clearLabel = 'Clear search',
  className,
  ...rest
}: SearchFieldProps) {
  return (
    <AriaSearchField {...rest} className={rx('able-Field able-SearchField', className)} data-size={size}>
      <FieldFrame label={label} description={description} errorMessage={errorMessage} necessityIndicator={necessityIndicator} isRequired={rest.isRequired}>
        <AriaGroup className="able-Field-control">
          <span className="able-Field-adornment" data-slot="prefix"><Icon name="search" /></span>
          <AriaInput className="able-Field-input able-SearchField-input" placeholder={placeholder} />
          <AriaButton className="able-Field-button able-SearchField-clear" aria-label={clearLabel}>
            <Icon name="close" size="small" />
          </AriaButton>
        </AriaGroup>
      </FieldFrame>
    </AriaSearchField>
  );
}
