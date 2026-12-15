'use client';

import type { ComponentPropsWithRef } from 'react';
import { composeRenderProps, Tooltip as AriaTooltip } from 'react-aria-components';
import { rx } from '../shared';
import { useKitScope } from '../provider/DesignProvider';

export { TooltipTrigger } from 'react-aria-components';
export type TooltipProps = ComponentPropsWithRef<typeof AriaTooltip>;

/** A short description on hover or keyboard focus. Escape hides it. Keep the trigger independently named. */
export function Tooltip({ className, style, ...rest }: TooltipProps) {
  return <AriaTooltip offset={8} {...useKitScope()} {...rest} className={rx('able-Tooltip', className)}
    // React Aria puts a z-index of its own inline, where a stylesheet cannot reach it.
    style={composeRenderProps(style, own => ({ zIndex: 'var(--able-layer-overlay)', ...own }))} />;
}
