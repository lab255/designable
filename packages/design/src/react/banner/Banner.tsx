'use client';

import { Button } from '../button/Button';
import type { ComponentPropsWithRef, ReactNode } from 'react';
import { Icon } from '../icon/Icon';
import type { Strings } from '../messages/catalogue';
import { useMessages } from '../messages/Messages';
import { cx, type Status } from '../shared';

export interface BannerProps extends Omit<ComponentPropsWithRef<'div'>, 'title'> {
  /** A short headline above the message. Leave it out when the message says it all. */
  title?: ReactNode;
  /** What kind of news this is. Sets the colour, the glyph and the role: danger interrupts as an alert, the rest are polite status messages. */
  tone?: Status;
  /**
   * One action that resolves the message, usually a small Button. It sits on
   * the trailing side, level with the first line of the message, while both
   * fit. When the message wraps it moves under the text, lined up with it.
   * It comes before the dismiss button in tab order.
   */
  action?: ReactNode;
  /** Shows a close button in the top trailing corner, level with the first line. Move focus somewhere sensible when the banner goes. */
  onDismiss?: () => void;
  /** The accessible name of the close button. */
  dismissLabel?: string;
  /** Replaces the banner's built-in words. */
  strings?: Strings<'banner'>;
}

/**
 * Inline feedback that stays with its subject. Danger interrupts, other
 * updates are announced politely. The banner never takes focus itself.
 */
export function Banner({ title, tone = 'info', className, children, action, onDismiss, dismissLabel, strings, ...rest }: BannerProps) {
  const m = useMessages('banner', strings);
  const dismiss = onDismiss && (
    <Button className="able-Banner-dismiss" aria-label={dismissLabel ?? m.dismiss} variant="ghost" size="small" iconOnly onPress={onDismiss}>
      <Icon name="close" />
    </Button>
  );
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} {...rest} className={cx('able-Banner', className)} data-tone={tone}
      data-titled={title ? '' : undefined}>
      {/* The glyph centres on the first line; it sits as far from the top edge as from the start edge. */}
      <span className="able-Banner-lead">
        <Icon name={tone} className="able-Banner-icon" />
      </span>
      {/* The action shares the first line while it fits, and drops under the text, in the same column, when it does not. */}
      <div className="able-Banner-content">
        <div className="able-Banner-body">
          {title && <strong className="able-Banner-title">{title}</strong>}
          {children}
        </div>
        {action && <div className="able-Banner-action">{action}</div>}
      </div>
      {/* Always the top trailing corner, centred on the first line, however the rest wraps. */}
      {dismiss}
    </div>
  );
}
