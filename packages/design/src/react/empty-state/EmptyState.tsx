import type { ComponentPropsWithRef, ReactNode } from 'react';
import { Heading } from '../text/Text';
import { cx } from '../shared';

export interface EmptyStateProps extends Omit<ComponentPropsWithRef<'div'>, 'title'> {
  title: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
}

/** Explain why a collection is empty and offer one useful next step. */
export function EmptyState({ title, icon, action, className, children, ...rest }: EmptyStateProps) {
  return (
    <div {...rest} className={cx('able-EmptyState', className)}>
      {icon && <span aria-hidden="true" className="able-EmptyState-icon">{icon}</span>}
      <Heading role="title3">{title}</Heading>
      {children && <div className="able-EmptyState-description">{children}</div>}
      {action && <div className="able-EmptyState-action">{action}</div>}
    </div>
  );
}
