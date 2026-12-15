'use client';

import { useId, type ComponentPropsWithRef, type ReactNode } from 'react';
import { cx } from '../../react/shared';
import { CountUp, type CountUpProps } from '../count-up/CountUp';
import { RevealGroup } from '../reveal/Reveal';
import { Section, SectionHeader, type SectionProps } from '../section/Section';
import type { SectionHeading } from '../feature-grid/FeatureGrid';

export interface StatBandProps extends Omit<SectionProps, 'title'>, Partial<SectionHeading> {
  /** `Stat`s: two to four. */
  children: ReactNode;
  /** Names the figures when there is no visible title. */
  label?: string;
}

/**
 * A row of headline figures. Each counts up once as the band scrolls into
 * view; the real values are in the page from the start. Give every figure
 * a label that says what was measured.
 */
export function StatBand({ overline, index, title, lead, align, label, padding = 'compact', className, children, ...rest }: StatBandProps) {
  const titleId = useId();
  return (
    <Section
      {...rest}
      padding={padding}
      aria-labelledby={title != null ? titleId : undefined}
      aria-label={title == null ? label : undefined}
      className={cx('able-StatBand', className)}
    >
      {title != null && <SectionHeader titleId={titleId} overline={overline} index={index} title={title} lead={lead} align={align} />}
      <RevealGroup as="dl" className="able-StatBand-list able-Cells" data-plain="">{children}</RevealGroup>
    </Section>
  );
}

export interface StatProps extends Omit<ComponentPropsWithRef<'div'>, 'prefix'>, Pick<CountUpProps, 'value' | 'from' | 'format' | 'prefix' | 'suffix'> {
  /** What the figure measures. */
  label: ReactNode;
  /** A line of context: the period, the comparison. */
  description?: ReactNode;
}

/** One figure in a `StatBand`: a term and its value, as a description list entry. */
export function Stat({ value, from, format, prefix, suffix, label, description, className, ...rest }: StatProps) {
  return (
    <div {...rest} className={cx('able-Stat', 'able-Cell', className)}>
      <dt className="able-Stat-label">{label}</dt>
      <dd className="able-Stat-value">
        <CountUp value={value} from={from} format={format} prefix={prefix} suffix={suffix} />
      </dd>
      {description != null && <dd className="able-Stat-description">{description}</dd>}
    </div>
  );
}
