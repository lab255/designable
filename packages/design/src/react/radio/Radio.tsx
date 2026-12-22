'use client';

import { createContext, useContext, type ReactNode } from 'react';
import {
  RadioButton as AriaRadioButton,
  RadioField as AriaRadioField,
  RadioGroup as AriaRadioGroup,
  type RadioFieldProps as AriaRadioFieldProps,
  type RadioGroupProps as AriaRadioGroupProps,
} from 'react-aria-components';
import { ChoiceHead, FieldError, FieldHelp, FieldLabelRow, necessityOf, type FieldProps } from '../field/Field';
import { rx } from '../shared';

const Ghost = /* @__PURE__ */ createContext<string | undefined>(undefined);

export interface RadioGroupProps extends Omit<AriaRadioGroupProps, 'children'>, FieldProps {
  /** Draw the proposed position without changing the selection. */
  ghostValue?: string;
  /** The options: `Radio` elements, each with a `value`. */
  children?: ReactNode;
  /** `card` gives each option its own bordered row: for a few weighty choices with descriptions. */
  variant?: 'plain' | 'card';
}

/**
 * One choice from a short list where every option should be visible at once.
 * The group is a single tab stop; arrow keys move between options and select
 * as they go. Past about six options, use a Select.
 */
export function RadioGroup({
  ghostValue,
  label,
  description,
  errorMessage,
  necessityIndicator,
  descriptionDisplay = 'inline',
  variant = 'plain',
  className,
  children,
  ...rest
}: RadioGroupProps) {
  const display = label != null ? descriptionDisplay : 'inline';
  return (
    <AriaRadioGroup {...rest} className={rx('able-Field able-ChoiceGroup', className)} data-variant={variant}>
      {label != null && (
        <FieldLabelRow necessity={necessityOf(necessityIndicator, rest.isRequired)} tip={display === 'tip' ? description : undefined}>
          {label}
        </FieldLabelRow>
      )}
      <div className="able-ChoiceGroup-items"><Ghost.Provider value={ghostValue}>{children}</Ghost.Provider></div>
      {description != null && <FieldHelp display={display}>{description}</FieldHelp>}
      <FieldError>{errorMessage}</FieldError>
    </AriaRadioGroup>
  );
}

export interface RadioProps extends Omit<AriaRadioFieldProps, 'children'> {
  /** The label. Without one, pass `aria-label`. */
  children?: ReactNode;
  /** Help shown under the label. Read out after it. */
  description?: ReactNode;
  /** `end` puts the label and its help first and the radio at the row's far edge, centred on them; the whole row is the target. */
  controlPosition?: 'start' | 'end';
  /** `tip` moves the description into a HelpTip after the label, so every option is one height. It is still announced with the radio. */
  descriptionDisplay?: FieldProps['descriptionDisplay'];
}

/** One option in a RadioGroup. */
export function Radio({ children, description, controlPosition = 'start', descriptionDisplay = 'inline', className, ...rest }: RadioProps) {
  const display = description != null && children != null ? descriptionDisplay : 'inline';
  return (
    <AriaRadioField {...rest} className={rx('able-Radio', className)} data-control-position={controlPosition} data-description-display={display}>
      <ChoiceHead position={controlPosition} tip={display === 'tip' ? description : undefined} label={children} part="able-Radio">
        <AriaRadioButton data-ghost={useContext(Ghost) === rest.value || undefined} className="able-Radio-button">
          <span className="able-Radio-box"><span className="able-Radio-dot" /></span>
          {children != null && <span className="able-Radio-label">{children}</span>}
        </AriaRadioButton>
      </ChoiceHead>
      {description != null && <FieldHelp display={display} className="able-Radio-description">{description}</FieldHelp>}
    </AriaRadioField>
  );
}

RadioGroup.ghostValue = 'position' as const;
