'use client';

import { Button } from '../button/Button';
import type { ComponentPropsWithRef, ReactNode } from 'react';
import { Icon } from '../icon/Icon';
import { cx, type Status } from '../shared';

export interface BannerProps extends Omit<ComponentPropsWithRef<'div'>, 'title'> {
  title?: ReactNode;
  tone?: Status;
  action?: ReactNode;
  onDismiss?: () => void;
  dismissLabel?: string;
}

/** Inline feedback that stays with its subject. Danger interrupts, other updates are announced politely. */
export function Banner({ title, tone = 'info', className, children, action, onDismiss, dismissLabel = 'Dismiss', ...rest }: BannerProps) {
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} {...rest} className={cx('able-Banner', className)} data-tone={tone}>
      <Icon name={tone} className="able-Banner-icon" />
      <div className="able-Banner-body">
        {title && <strong className="able-Banner-title">{title}</strong>}
        {children}
        {action && <div className="able-Banner-action">{action}</div>}
      </div>
      {onDismiss && (
        <Button className="able-Banner-dismiss" aria-label={dismissLabel} variant="ghost" size="small" iconOnly onPress={onDismiss}>
          <Icon name="close" />
        </Button>
      )}
    </div>
  );
}
