'use client';

import type { ComponentPropsWithRef } from 'react';
import { Toolbar as AriaToolbar } from 'react-aria-components';
import { rx } from '../shared';

export type ToolbarProps = ComponentPropsWithRef<typeof AriaToolbar>;

/** A named group of frequent actions. Tab in once, then use arrow keys along the toolbar. */
export function Toolbar({ className, ...rest }: ToolbarProps) {
  return <AriaToolbar {...rest} className={rx('able-Toolbar', className)} />;
}
