'use client';

import type { ComponentPropsWithRef } from 'react';
import { composeRenderProps, Tooltip as AriaTooltip, TooltipTrigger as AriaTooltipTrigger } from 'react-aria-components';
import { rx } from '../shared';
import { useKit, useKitScope } from '../provider/DesignProvider';
import { useOverlayContainer } from '../provider/OverlayContainer';

/** Hover waits for the kit's tooltipDelay (700 ms by default). Keyboard focus is immediate. */
export function TooltipTrigger({ delay, ...rest }: ComponentPropsWithRef<typeof AriaTooltipTrigger>) {
  const kit = useKit();
  return <AriaTooltipTrigger {...rest} delay={delay ?? kit.web.tooltipDelay ?? 700} />;
}

export type TooltipProps = ComponentPropsWithRef<typeof AriaTooltip>;

/** A short description on hover or keyboard focus. Escape hides it. Keep the trigger independently named. */
export function Tooltip({ className, style, ...rest }: TooltipProps) {
  // An open dialog makes everything outside it inert, its own tooltips too, and
  // an inert tooltip closes as the pointer reaches it (WCAG 1.4.13). This
  // attribute is how React Aria marks what stays live above a dialog.
  return <AriaTooltip offset={8} {...useKitScope()} {...useOverlayContainer()} data-react-aria-top-layer="true" {...rest} className={rx('able-Tooltip', className)}
    // React Aria puts a z-index of its own inline, where a stylesheet cannot reach it.
    style={composeRenderProps(style, own => ({ zIndex: 'var(--able-layer-overlay)', ...own }))} />;
}
