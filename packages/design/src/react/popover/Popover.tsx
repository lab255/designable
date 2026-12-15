'use client';

import type { ComponentPropsWithRef } from 'react';
import { composeRenderProps, Popover as AriaPopover } from 'react-aria-components';
import { rx } from '../shared';
import { useKitScope } from '../provider/DesignProvider';

export { DialogTrigger as PopoverTrigger } from 'react-aria-components';
export type PopoverProps = ComponentPropsWithRef<typeof AriaPopover>;

/**
 * Anchors a floating surface to a trigger. Pair with PopoverTrigger and a
 * Button, or nest inside MenuTrigger, Select or ComboBox. Content owns its
 * padding. Escape dismisses the surface and restores focus to the trigger.
 */
export function Popover({ className, style, ...rest }: PopoverProps) {
  return <AriaPopover {...useKitScope()} {...rest} className={rx('able-Popover', className)}
    // React Aria puts a z-index of its own inline, where a stylesheet cannot reach it.
    style={composeRenderProps(style, own => ({ zIndex: 'var(--able-layer-overlay)', ...own }))} />;
}
