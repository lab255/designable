import type { ComponentPropsWithRef, ReactNode } from 'react';
import { Surface } from '../surface/Surface';
import { Text } from '../text/Text';
import { Stack, Inline } from '../layout/Layout';
import { cx } from '../shared';
export interface StatCardProps extends ComponentPropsWithRef<'div'> {
  label: string;
  value: ReactNode;
  unit?: string;
  delta?: { direction: 'up' | 'down' | 'steady'; label: string };
  sparkline?: ReactNode;
}
/** One measure with a comparison period. Direction describes change independently of whether it is desirable. */
export function StatCard({ label, value, unit, delta, sparkline, className, ...rest }: StatCardProps) {
  return (
    <Surface {...rest} className={cx('able-StatCard', className)}>
      <Stack gap="sm">
        <Text role="callout" tone="secondary">
          {label}
        </Text>
        <Inline align="baseline">
          <Text role="large-title" numeric style={unit ? undefined : { flex: 1 }}>
            {value}
          </Text>
          {unit && (
            <Text as="span" tone="secondary">
              {unit}
            </Text>
          )}
        </Inline>
        {delta && (
          <Text role="footnote" numeric>
            <span aria-hidden>{{ up: '↑', down: '↓', steady: '→' }[delta.direction]}</span>{' '}
            {{ up: 'Up', down: 'Down', steady: 'Steady' }[delta.direction]} {delta.label}
          </Text>
        )}
        {sparkline}
      </Stack>
    </Surface>
  );
}
