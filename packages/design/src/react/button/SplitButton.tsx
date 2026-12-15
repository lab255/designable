'use client';

import { useRef, useState, type ReactNode, type Ref } from 'react';
import { MenuTrigger } from 'react-aria-components';
import { Icon } from '../icon/Icon';
import { Menu } from '../menu/Menu';
import type { Strings } from '../messages/catalogue';
import { useMessages } from '../messages/Messages';
import { Popover } from '../popover/Popover';
import { useMergedRef } from '../useMergedRef';
import { Button, type ButtonProps } from './Button';
import { ButtonGroup } from './ButtonGroup';
import type { MenuOwner } from './MenuButton';

export interface SplitButtonProps
  extends Omit<ButtonProps, 'children' | 'iconOnly' | 'iconEnd' | 'fullWidth' | 'onLongPress' | 'ref' | 'className' | 'strings'>,
    MenuOwner {
  /** The main action's label. */
  label: ReactNode;
  /** Names the small button that opens the menu. Say what the menu holds: "More ways to send". */
  menuLabel?: string;
  /**
   * Let a long press on the main button open the menu as well. The menu
   * button beside it remains the visible way in, and the keyboard's
   * context-menu key or Shift + F10 does the same from the main button.
   */
  longPress?: boolean;
  /** The group that holds both buttons. */
  ref?: Ref<HTMLDivElement>;
  className?: string;
  /** Replaces the built-in words: the menu button's name and the long-press hint. */
  strings?: Strings<'splitButton'>;
}

/**
 * One main action with a menu of alternatives attached: Send, with Send
 * later and Save as draft behind the chevron. Two buttons joined into one
 * piece, each a tab stop of its own: the main button acts at once, the
 * chevron opens the menu.
 *
 * Use it when one choice is right nearly every time. If the choices are
 * equals, use a `MenuButton`, so nobody acts before seeing them.
 */
export function SplitButton({
  label,
  children,
  onAction,
  placement = 'bottom end',
  menuProps,
  isOpen,
  defaultOpen = false,
  onOpenChange,
  menuLabel,
  strings,
  longPress = false,
  ref,
  variant = 'outline',
  tone,
  size,
  isDisabled,
  className,
  ...button
}: SplitButtonProps) {
  const m = useMessages('splitButton', strings);
  const group = useRef<HTMLDivElement>(null);
  const [own, setOwn] = useState(defaultOpen);
  const open = isOpen ?? own;
  const setOpen = (next: boolean) => {
    setOwn(next);
    onOpenChange?.(next);
  };
  return (
    <ButtonGroup
      joined
      className={className}
      data-split=""
      ref={useMergedRef(group, ref)}
    >
      <Button
        {...button}
        variant={variant}
        tone={tone}
        size={size}
        isDisabled={isDisabled}
        onLongPress={longPress ? () => setOpen(true) : undefined}
        longPressDescription={m.longPress}
      >
        {label}
      </Button>
      <MenuTrigger isOpen={open} onOpenChange={setOpen}>
        <Button variant={variant} tone={tone} size={size} isDisabled={isDisabled} iconOnly aria-label={menuLabel ?? m.menu}>
          <Icon name="chevron-down" />
        </Button>
        {/* Anchored to the pair, so the menu lines up with the whole control, not its chevron. */}
        <Popover triggerRef={group} placement={placement}>
          <Menu {...menuProps} onAction={(key) => onAction?.(key)}>{children}</Menu>
        </Popover>
      </MenuTrigger>
    </ButtonGroup>
  );
}
