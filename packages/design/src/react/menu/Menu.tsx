'use client';

import type { ComponentPropsWithRef, ReactNode } from 'react';
import {
  Menu as AriaMenu, MenuItem as AriaMenuItem, MenuSection as AriaMenuSection,
  MenuTrigger as AriaMenuTrigger, Text, type MenuTriggerProps,
} from 'react-aria-components';
import { useHighlight } from '../highlight/useHighlight';
import { Icon } from '../icon/Icon';
import { OverlayTriggerButton, useOverlayPressStart } from '../provider/OverlayContainer';
import { cx, rx, type Tone } from '../shared';

export { SubmenuTrigger, Header as MenuHeader, Separator as MenuSeparator } from 'react-aria-components';

export function MenuTrigger({ children, ...props }: MenuTriggerProps) {
  return <AriaMenuTrigger {...props}><OverlayTriggerButton>{children}</OverlayTriggerButton></AriaMenuTrigger>;
}

export type MenuProps<T extends object = object> = ComponentPropsWithRef<typeof AriaMenu<T>>;

/** A command list inside a Popover. Arrow keys move between commands and into submenus. Type to jump by name. */
export function Menu<T extends object>({ className, ...rest }: MenuProps<T>) {
  return <AriaMenu {...rest} ref={useHighlight(rest.ref)} className={rx('able-Menu', className)} />;
}

export type MenuSectionProps<T extends object = object> = ComponentPropsWithRef<typeof AriaMenuSection<T>>;

/** A group of related commands. Name it with MenuHeader or aria-label. */
export function MenuSection<T extends object>({ className, ...rest }: MenuSectionProps<T>) {
  return <AriaMenuSection {...rest} className={cx('able-MenuSection', className)} />;
}

export interface MenuItemProps<T extends object = object> extends Omit<ComponentPropsWithRef<typeof AriaMenuItem<T>>, 'children'> {
  children: ReactNode;
  /** Display only. Register the key combination in the application. */
  shortcut?: string;
  /** Supporting text included in the command’s accessible name. */
  description?: ReactNode;
  tone?: Extract<Tone, 'neutral' | 'danger'>;
  iconStart?: ReactNode;
  /**
   * Run commands from `onAction`, here or on the `Menu`, not from this. A key
   * press is reported on key up, and with reduced motion the menu has closed
   * by then, so the command would never run.
   */
  onPress?: ComponentPropsWithRef<typeof AriaMenuItem<T>>['onPress'];
}

/** One command, link or selectable option. Supply textValue for a rich label. */
export function MenuItem<T extends object>({
  className, children, shortcut, description, iconStart, tone = 'neutral', textValue, ...rest
}: MenuItemProps<T>) {
  return (
    <AriaMenuItem {...rest} onPressStart={useOverlayPressStart(rest.onPressStart)} className={rx('able-MenuItem', className)} data-tone={tone}
      textValue={textValue ?? (typeof children === 'string' ? children : undefined)}>
      {({ hasSubmenu, isSelected, selectionMode }) => (
        <>
          {selectionMode === 'multiple' && (
            <span className="able-MenuItem-box" aria-hidden="true">{isSelected && <Icon name="check" />}</span>
          )}
          {iconStart}
          <Text slot="label" className="able-MenuItem-label">
            <span>
              {children}
              {description && <span className="able-MenuItem-description">{description}</span>}
            </span>
            {shortcut && <kbd dir="ltr" className="able-MenuItem-shortcut">{shortcut}</kbd>}
          </Text>
          {selectionMode === 'single' && <span className="able-MenuItem-mark">{isSelected && <Icon name="check" />}</span>}
          {hasSubmenu && <Icon name="chevron-right" data-flip="" />}
        </>
      )}
    </AriaMenuItem>
  );
}
