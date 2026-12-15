import type { ComponentPropsWithRef, ReactNode } from 'react';
import { EmptyState, type EmptyStateProps } from '../empty-state/EmptyState';
import { Badge, type BadgeProps } from '../badge/Badge';
import { Icon } from '../icon/Icon';
import { Inline } from '../layout/Layout';
import { cx } from '../shared';

export type ErrorStateProps = Omit<EmptyStateProps, 'icon'>;
/** Explain the failure, whether work was saved and how to recover. */
export function ErrorState({ className, ...rest }: ErrorStateProps) {
  return (
    <EmptyState
      role="alert"
      {...rest}
      className={cx('able-ErrorState', className)}
      icon={<Icon name="danger" />}
    />
  );
}
export type PermissionStateProps = ErrorStateProps;
/** Name the hidden resource and tell the reader who can grant access. */
export function PermissionState({ className, ...rest }: PermissionStateProps) {
  return (
    <EmptyState
      role="status"
      {...rest}
      className={cx('able-PermissionState', className)}
      icon={<Icon name="lock" />}
    />
  );
}
export interface StaleBadgeProps extends BadgeProps {
  age: string;
}
/** Pass a relative age such as "8 minutes ago". */
export function StaleBadge({ age, className, ...rest }: StaleBadgeProps) {
  return (
    <Badge {...rest} className={cx('able-StaleBadge', className)}>
      <Icon name="clock" />
      Updated {age}
    </Badge>
  );
}
export interface OfflineNoticeProps extends ComponentPropsWithRef<'div'> {
  age: string;
  action?: ReactNode;
}
/** Keep the last known data visible with its age and an optional retry action. */
export function OfflineNotice({ age, action, children, className, ...rest }: OfflineNoticeProps) {
  return (
    <Inline role="status" {...rest} className={cx('able-OfflineNotice', className)}>
      <strong>Offline</strong>
      <StaleBadge age={age} />
      {children}
      {action}
    </Inline>
  );
}
