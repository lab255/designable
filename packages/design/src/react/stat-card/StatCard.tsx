'use client';
import { useMessages } from '../messages/Messages';
import type { Strings } from '../messages/catalogue';
import type { ComponentPropsWithRef, CSSProperties, ReactNode } from 'react';
import { Surface } from '../surface/Surface';
import { Text } from '../text/Text';
import { Stack } from '../layout/Layout';
import { Icon } from '../icon/Icon';
import type { IconName } from '../icon/icons';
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
  /**
   * Where the unit sits beside the value. `baseline` (the default) sets it on the value's baseline,
   * like `16 min`; `top` hangs it from the top of the value's capitals, like a price `€84`.
   * The unit always follows the value at about a thin space.
   */
  unitAlign?: 'baseline' | 'top';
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
  /**
   * The change, as a fraction, at which the colour reaches full strength. Smaller changes are
   * paler, and a change under half of it is drawn as a slight trend (a zig-zag) rather than a
   * strong one (a single bent stroke). Defaults to `0.1` (10 %).
   */
  fullAt?: number;
}
/**
 * One measure with a comparison period. Direction describes change independently of whether it
 * is desirable: the trend icon rises or falls, and is a zig-zag for a slight change (under half of
 * `fullAt`) or a single bent stroke for a strong one; the word says Up, Down or Steady. Set
 * `goodDirection` and a `trendTone` to also show whether the change is good, with a colour whose
 * strength follows the size of the change.
 */
export function StatCard({
  label,
  value,
  unit,
  unitAlign = 'baseline',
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
  // How large the change is against `fullAt`, from 0 to 1. Unknown sizes count as full.
  const size = delta?.change == null || !(fullAt > 0) ? 1 : Math.min(1, Math.abs(delta.change) / fullAt);
  const strength = trend === 'steady' ? 0 : size;
  const glyph: IconName | undefined =
    delta &&
    (delta.direction === 'steady'
      ? 'arrow-right'
      : (('trend-' + delta.direction + (size < 0.5 ? '-slight' : '')) as IconName));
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
        <p className="able-StatCard-figure" data-unit-align={unit ? unitAlign : undefined}>
          <span className="able-StatCard-value">{value}</span>
          {unit && (
            <span className="able-StatCard-unit">
              <span className="able-StatCard-unit-text">{unit}</span>
            </span>
          )}
        </p>
        {delta && (
          <Text role="footnote" numeric className="able-StatCard-delta">
            <span aria-hidden className="able-StatCard-arrow" data-size={delta.direction === 'steady' ? undefined : size < 0.5 ? 'slight' : 'strong'}>
              <Icon name={glyph!} data-flip="" />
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
