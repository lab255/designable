'use client';

import { DialogPanel, type DialogProps } from '../dialog/Dialog';
import { cx } from '../shared';

export interface SheetProps extends DialogProps {
  edge?: 'start' | 'end' | 'bottom';
}

/** A modal drawer for navigation or supporting controls. Inline edges follow reading direction. */
export function Sheet({ className, edge = 'end', ...rest }: SheetProps) {
  return <DialogPanel {...rest} edge={edge} className={cx('able-Sheet', className)} />;
}

export { Sheet as Drawer, type SheetProps as DrawerProps };
