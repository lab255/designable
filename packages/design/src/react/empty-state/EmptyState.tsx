import { cloneElement, isValidElement, type ComponentPropsWithRef, type ReactNode } from 'react';
import { Button, ButtonLink, type ButtonLook } from '../button/Button';
import { Heading } from '../text/Text';
import { cx } from '../shared';

export interface EmptyStateProps extends Omit<ComponentPropsWithRef<'div'>, 'title'> {
  title: ReactNode;
  /** Use small in a pane or picker. The title and children read as one line of prose. */
  size?: 'small' | 'regular';
  icon?: ReactNode;
  /** A Button or ButtonLink. In a small empty state it appears as a link after the message. */
  action?: ReactNode;
}

/** Explain why a collection is empty and offer one useful next step. */
export function EmptyState({ title, size = 'regular', icon, action, className, children, ...rest }: EmptyStateProps) {
  const mark = icon && <span aria-hidden="true" className="able-EmptyState-icon">{icon}</span>;
  if (size === 'small') {
    const link = isValidElement<ButtonLook>(action) && (action.type === Button || action.type === ButtonLink)
      ? cloneElement(action, { variant: 'link' })
      : action;
    return (
      <div {...rest} className={cx('able-EmptyState', className)} data-size={size}>
        <div>{mark}{title}{children != null && <> {children}</>}{link != null && <> {link}</>}</div>
      </div>
    );
  }
  return (
    <div {...rest} className={cx('able-EmptyState', className)} data-size={size}>
      {mark}
      <Heading role="title3">{title}</Heading>
      {children && <div className="able-EmptyState-description">{children}</div>}
      {action && <div className="able-EmptyState-action">{action}</div>}
    </div>
  );
}
