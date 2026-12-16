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
   * fit. In a narrow banner it moves under the message and the dismiss
   * button comes with it, so the two always share a line. It comes before
   * the dismiss button in tab order.
   */
  action?: ReactNode;
  /** Shows a close button in the trailing corner. Move focus somewhere sensible when the banner goes. */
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
      {/* The glyph stands on a line set in the first line's own type, so it centres on that line's capitals. */}
      <span className="able-Banner-lead">
        <Icon name={tone} className="able-Banner-icon" />
      </span>
      {/* Body and controls wrap as a pair: the controls drop under the text only when the body would fall below its measure. */}
      <div className="able-Banner-content">
        <div className="able-Banner-body">
          {title && <strong className="able-Banner-title">{title}</strong>}
          {children}
        </div>
        {/* An action and the dismiss button always share a line: level with the first line of text, or together under the text. */}
        {action && (
          <div className="able-Banner-controls">
            <div className="able-Banner-action">{action}</div>
            {dismiss}
          </div>
        )}
      </div>
      {!action && dismiss}
    </div>
  );
}
