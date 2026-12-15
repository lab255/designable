'use client';

import { createContext, useContext, type ComponentPropsWithRef } from 'react';
import { Link as AriaLink } from 'react-aria-components';
import { cx, rx } from '../shared';

export const SidebarDismiss = createContext<(() => void) | undefined>(undefined);
export type SidebarProps = ComponentPropsWithRef<'nav'>;

/** A navigation landmark for a section of the app. Label separate sidebars distinctly. */
export function Sidebar({ className, ...rest }: SidebarProps) {
  return <nav aria-label="Navigation" {...rest} className={cx('able-Sidebar', className)} />;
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
