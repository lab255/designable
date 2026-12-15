import type { ComponentPropsWithRef, ReactNode } from 'react';
import { Inline, Stack } from '../layout/Layout';
import { Heading, Text } from '../text/Text';
import { cx } from '../shared';

export interface PageHeaderProps extends Omit<ComponentPropsWithRef<'header'>, 'title'> {
  title: ReactNode;
  breadcrumbs?: ReactNode;
  status?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  tabs?: ReactNode;
}
/** Page identity and primary action. The title remains the single level-one heading as controls wrap. */
export function PageHeader({
  title,
  breadcrumbs,
  status,
  meta,
  actions,
  tabs,
  className,
  ...rest
}: PageHeaderProps) {
  return (
    <Stack as="header" gap="md" className={cx('able-PageHeader', className)} {...rest}>
      {breadcrumbs}
      <Inline justify="between" gap="md">
        <Stack gap="xs">
          <Inline>
            <Heading level={1}>{title}</Heading>
            {status}
          </Inline>
          {meta && (
            <Text as="div" tone="secondary" role="callout">
              {meta}
            </Text>
          )}
        </Stack>
        {actions && <Inline>{actions}</Inline>}
      </Inline>
      {tabs}
    </Stack>
  );
}
