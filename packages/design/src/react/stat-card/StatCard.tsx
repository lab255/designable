'use client';
import { useMessages } from '../messages/Messages';
import type { Strings } from '../messages/catalogue';
import type { ComponentPropsWithRef, CSSProperties, ReactNode } from 'react';
import { Surface } from '../surface/Surface';
import { Text } from '../text/Text';
import { Stack, Inline } from '../layout/Layout';
import { cx } from '../shared';
export interface StatCardDelta {
  direction: 'up' | 'down' | 'steady';
  label: string;
  /**
   * The size of the change as a fraction (`0.08` for 8 %). Its sign is ignored: `direction` says
   * which way. With a `trendTone`, it sets how strongly the change is coloured; without it, the
   * colour is at full strength.
   */
  change?: number;
}
export interface StatCardProps extends ComponentPropsWithRef<'div'> {
  strings?: Strings<'statCard'>;
  label: string;
  value: ReactNode;
  unit?: string;
  delta?: StatCardDelta;
  sparkline?: ReactNode;
  /**
   * Colours the change in the status colours, green when it is good and red when it is bad.
   * `icon` tints the arrow, `value` the arrow and the figure, `row` the whole comparison line.
   * The arrow and the word always carry the direction too. Defaults to `none`.
   */
  trendTone?: 'none' | 'icon' | 'value' | 'row';
  /** Which direction is good for this measure: `up` for orders, `down` for dispatch time. Defaults to `up`. */
  goodDirection?: 'up' | 'down';
  /** The change, as a fraction, at which the colour reaches full strength. Smaller changes are paler. Defaults to `0.1` (10 %). */
  fullAt?: number;
}
/**
 * One measure with a comparison period. Direction describes change independently of whether it
 * is desirable; set `goodDirection` and a `trendTone` to also show whether the change is good,
 * with a colour whose strength follows the size of the change.
 */
export function StatCard({
  label,
  value,
  unit,
  delta,
  sparkline,
  trendTone = 'none',
  goodDirection = 'up',
  fullAt = 0.1,
  className,
  style,
  strings,
  ...rest
}: StatCardProps) {
  const m = useMessages('statCard', strings);
  const toned = trendTone !== 'none' && delta != null;
  const trend =
    !toned || delta.direction === 'steady' ? 'steady' : delta.direction === goodDirection ? 'good' : 'bad';
  const strength =
    trend === 'steady'
      ? 0
      : delta?.change == null || !(fullAt > 0)
        ? 1
        : Math.min(1, Math.abs(delta.change) / fullAt);
  return (
    <Surface
      {...rest}
      className={cx('able-StatCard', className)}
      data-trend-tone={toned ? trendTone : undefined}
      data-trend={toned ? trend : undefined}
      style={toned ? ({ '--able-_strength': strength, ...style } as CSSProperties) : style}
    >
      <Stack gap="sm">
        <Text role="callout" tone="secondary">
          {label}
        </Text>
        <Inline align="baseline">
          <Text role="large-title" numeric className="able-StatCard-value" style={unit ? undefined : { flex: 1 }}>
            {value}
          </Text>
          {unit && (
            <Text as="span" tone="secondary">
              {unit}
            </Text>
          )}
        </Inline>
        {delta && (
          <Text role="footnote" numeric className="able-StatCard-delta">
            <span aria-hidden className="able-StatCard-arrow">
              {{ up: '↑', down: '↓', steady: '→' }[delta.direction]}
            </span>{' '}
            {m[delta.direction]}
            {trend !== 'steady' && <span className="able-visually-hidden">, {m[trend === 'good' ? 'better' : 'worse']},</span>}{' '}
            {delta.label}
          </Text>
        )}
        {sparkline}
      </Stack>
    </Surface>
  );
}
