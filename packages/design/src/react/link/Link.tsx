'use client';

import type { ComponentPropsWithRef } from 'react';
import { Link as AriaLink } from 'react-aria-components';
import { rx, type Tone } from '../shared';

export interface LinkProps extends ComponentPropsWithRef<typeof AriaLink> {
  tone?: Tone;
}

/** An underlined navigation target in running text. Enter follows the destination. */
export function Link({ tone = 'accent', className, ...rest }: LinkProps) {
  return <AriaLink {...rest} className={rx('able-Link', className)} data-tone={tone} />;
}
