'use client';

import type { ComponentPropsWithRef } from 'react';
import { Tooltip as AriaTooltip } from 'react-aria-components';
import { rx } from '../shared';
import { useKitScope } from '../provider/DesignProvider';

export { TooltipTrigger } from 'react-aria-components';
export type TooltipProps = ComponentPropsWithRef<typeof AriaTooltip>;

/** A short description on hover or keyboard focus. Escape hides it. Keep the trigger independently named. */
export function Tooltip({ className, ...rest }: TooltipProps) {
  return <AriaTooltip offset={8} {...useKitScope()} {...rest} className={rx('able-Tooltip', className)} />;
}
