'use client';

import { createContext, useContext, type ReactNode } from 'react';
import {
  ToggleButton as AriaToggleButton,
  ToggleButtonGroup as AriaToggleButtonGroup,
  type ToggleButtonGroupProps as AriaToggleButtonGroupProps,
  type ToggleButtonProps as AriaToggleButtonProps,
} from 'react-aria-components';
import { rx, type Size } from '../shared';

interface ToggleLook {
  /** `outline` stands alone; `ghost` belongs in a toolbar. */
  variant?: 'outline' | 'ghost';
  size?: Size;
}

const LookContext = /* @__PURE__ */ createContext<ToggleLook>({});

export interface ToggleButtonProps extends Omit<AriaToggleButtonProps, 'children'>, ToggleLook {
  children?: ReactNode;
  /** An icon before the label. */
  iconStart?: ReactNode;
  /** Icon-only: square, with no visible label. Requires `aria-label`. Pass the icon as the child. */
  iconOnly?: boolean;
}

/**
 * A button that stays pressed: Bold, Mute, Pin, Show grid. Space or Enter
 * toggles it and it is announced as pressed or not pressed. Its label does
 * not change with its state; the state is the tint and the pressed
 * semantics, never the words.
 *
 * For a setting in a form, use a Switch or Checkbox instead.
 */
export function ToggleButton({ variant, size, iconStart, iconOnly, className, children, ...rest }: ToggleButtonProps) {
  const group = useContext(LookContext);
  return (
    <AriaToggleButton
      {...rest}
      className={rx('able-Button able-ToggleButton', className)}
      data-variant={variant ?? group.variant ?? 'outline'}
      data-tone="neutral"
      data-size={size ?? group.size ?? 'regular'}
      data-icon-only={iconOnly || undefined}
    >
      {iconOnly ? (
        <span className="able-Button-icon">{children}</span>
      ) : (
        <>
          {iconStart != null && <span className="able-Button-icon" data-slot="start">{iconStart}</span>}
          <span className="able-Button-label">{children}</span>
        </>
      )}
    </AriaToggleButton>
  );
}

export interface ToggleButtonGroupProps extends Omit<AriaToggleButtonGroupProps, 'children'>, ToggleLook {
  /** `ToggleButton` elements, each with an `id`. */
  children?: ReactNode;
}

/**
 * Related toggle buttons joined into one control: text styles, alignment,
 * map layers. `selectionMode="multiple"` lets any number be on;
 * `"single"` allows at most one. The group is a toolbar-style single tab
 * stop and arrow keys move between the buttons.
 *
 * When exactly one must always be selected and it switches a view, use a
 * SegmentedControl.
 */
export function ToggleButtonGroup({ variant = 'outline', size = 'regular', className, children, ...rest }: ToggleButtonGroupProps) {
  return (
    <AriaToggleButtonGroup {...rest} className={rx('able-ToggleButtonGroup', className)} data-variant={variant}>
      <LookContext.Provider value={{ variant, size }}>{children}</LookContext.Provider>
    </AriaToggleButtonGroup>
  );
}
