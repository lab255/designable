'use client';

import type { ReactNode, Ref } from 'react';
import {
  Button as AriaButton,
  Link as AriaLink,
  type ButtonProps as AriaButtonProps,
  type LinkProps as AriaLinkProps,
} from 'react-aria-components';
import { rx, type Size, type Tone, type Variant } from '../shared';

interface ButtonLook {
  /** `solid` is the one primary action in a view. */
  variant?: Variant;
  tone?: Tone;
  size?: Size;
  /** An icon before the label. */
  iconStart?: ReactNode;
  /** An icon after the label. */
  iconEnd?: ReactNode;
  /** Fill the width of the container. */
  fullWidth?: boolean;
  /**
   * Icon-only: square, with no visible label. Requires `aria-label`.
   * Pass the icon as the child.
   */
  iconOnly?: boolean;
}

export interface ButtonProps extends Omit<AriaButtonProps, 'children'>, ButtonLook {
  children?: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}

function Content({ iconStart, iconEnd, children }: Pick<ButtonLook, 'iconStart' | 'iconEnd'> & { children?: ReactNode }) {
  return (
    <>
      {iconStart != null && <span className="able-Button-icon" data-slot="start">{iconStart}</span>}
      <span className="able-Button-label">{children}</span>
      {iconEnd != null && <span className="able-Button-icon" data-slot="end">{iconEnd}</span>}
    </>
  );
}

/**
 * A button. Press it with a pointer, Space or Enter; it responds on
 * press-down and fires on release, and cancels if the pointer leaves.
 *
 * While `isPending`, it keeps focus and its width, shows progress, and
 * ignores presses.
 *
 * Its shape comes from the kit's `radius` and `corners`, and its depth from
 * `relief`: raised, flat or sunk. Ghost and link buttons have no body, so they
 * stay flat.
 */
export function Button({
  variant = 'outline',
  tone = variant === 'outline' || variant === 'ghost' ? 'neutral' : 'accent',
  size = 'regular',
  iconStart,
  iconEnd,
  fullWidth,
  iconOnly,
  className,
  children,
  ...rest
}: ButtonProps) {
  return (
    <AriaButton
      {...rest}
      className={rx('able-Button', className)}
      data-variant={variant}
      data-tone={tone}
      data-size={size}
      data-full-width={fullWidth || undefined}
      data-icon-only={iconOnly || undefined}
    >
      {({ isPending }) => (
        <>
          {iconOnly ? (
            <span className="able-Button-icon">{children}</span>
          ) : (
            <Content iconStart={iconStart} iconEnd={iconEnd}>{children}</Content>
          )}
          {isPending && <span className="able-Button-spinner" aria-hidden="true" />}
        </>
      )}
    </AriaButton>
  );
}

export interface ButtonLinkProps extends Omit<AriaLinkProps, 'children'>, ButtonLook {
  children?: ReactNode;
  ref?: Ref<HTMLAnchorElement>;
}

/** A link that looks like a button: for navigation that deserves a button's weight. */
export function ButtonLink({
  variant = 'outline',
  tone = variant === 'outline' || variant === 'ghost' ? 'neutral' : 'accent',
  size = 'regular',
  iconStart,
  iconEnd,
  fullWidth,
  iconOnly,
  className,
  children,
  ...rest
}: ButtonLinkProps) {
  return (
    <AriaLink
      {...rest}
      className={rx('able-Button', className)}
      data-variant={variant}
      data-tone={tone}
      data-size={size}
      data-full-width={fullWidth || undefined}
      data-icon-only={iconOnly || undefined}
    >
      {iconOnly ? (
        <span className="able-Button-icon">{children}</span>
      ) : (
        <Content iconStart={iconStart} iconEnd={iconEnd}>{children}</Content>
      )}
    </AriaLink>
  );
}
