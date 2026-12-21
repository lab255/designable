'use client';

import { createContext, useContext, type ComponentPropsWithRef } from 'react';
import { Link as AriaLink } from 'react-aria-components';
import type { Strings } from '../messages/catalogue';
import { useMessages } from '../messages/Messages';
import { cx, rx } from '../shared';

export const SidebarDismiss = /* @__PURE__ */ createContext<(() => void) | undefined>(undefined);
export interface SidebarProps extends ComponentPropsWithRef<'nav'> {
  strings?: Strings<'sidebar'>;
}

/** A navigation landmark for a section of the app. Label separate sidebars distinctly. */
export function Sidebar({ className, strings, ...rest }: SidebarProps) {
  const m = useMessages('sidebar', strings);
  return <nav aria-label={m.label} {...rest} className={cx('able-Sidebar', className)} />;
}

export interface SidebarItemProps extends ComponentPropsWithRef<typeof AriaLink> {
  isCurrent?: boolean;
}

/** A destination reached with Tab and Enter. The current page is marked visually and announced. */
export function SidebarItem({ isCurrent, onPress, className, ...rest }: SidebarItemProps) {
  const dismiss = useContext(SidebarDismiss);
  return (
    <AriaLink aria-current={isCurrent ? 'page' : undefined} {...rest} className={rx('able-SidebarItem', className)}
      onPress={event => { onPress?.(event); dismiss?.(); }} />
  );
}
