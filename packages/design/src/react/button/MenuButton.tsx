'use client';

import type { ReactNode } from 'react';
import { MenuTrigger, type Key } from 'react-aria-components';
import { Icon } from '../icon/Icon';
import { Menu, type MenuProps } from '../menu/Menu';
import { Popover, type PopoverProps } from '../popover/Popover';
import { Button, type ButtonProps } from './Button';

type Placement = PopoverProps['placement'];

export interface MenuOwner {
  /** The commands: `MenuItem` elements, with `MenuSection`, `MenuSeparator` or `SubmenuTrigger` where they help. */
  children: ReactNode;
  /** Called with the `id` of the chosen `MenuItem`. An item can also carry its own `onAction`. */
  onAction?: (key: Key) => void;
  /** Where the menu opens, relative to the button. */
  placement?: Placement;
  /** Anything else for the menu, such as `selectionMode` and `selectedKeys`, or `disabledKeys`. */
  menuProps?: Omit<MenuProps<object>, 'children' | 'onAction'>;
  /** Whether the menu is open, when you control it. */
  isOpen?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
}

export interface MenuButtonProps
  extends Omit<ButtonProps, 'children' | 'action' | 'state' | 'onLongPress' | 'longPressDescription'>,
    MenuOwner {
  /**
   * What the button says. For an `iconOnly` button this is the icon, and
   * `aria-label` names it.
   */
  label: ReactNode;
}

/**
 * A button that opens a menu of commands. Press it, or use Enter, Space or
 * the down arrow; arrow keys move through the menu, typing jumps to a
 * command, and Escape closes it and returns focus to the button.
 *
 * A chevron after the label says a menu will open. An `iconOnly` button,
 * such as a "more" button, has no room for one, so name it for what it
 * holds: "More actions", not "Menu".
 */
export function MenuButton({
  label,
  children,
  onAction,
  placement = 'bottom start',
  menuProps,
  isOpen,
  defaultOpen,
  onOpenChange,
  iconEnd,
  ...button
}: MenuButtonProps) {
  return (
    <MenuTrigger isOpen={isOpen} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
      <Button {...button} iconEnd={button.iconOnly ? undefined : iconEnd ?? <Icon name="chevron-down" />}>
        {label}
      </Button>
      <Popover placement={placement}>
        <Menu {...menuProps} onAction={(key) => onAction?.(key)}>{children}</Menu>
      </Popover>
    </MenuTrigger>
  );
}
