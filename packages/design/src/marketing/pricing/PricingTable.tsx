'use client';

import { useId, useState, type ReactNode } from 'react';
import { ButtonLink } from '../../react/button/Button';
import { Icon } from '../../react/icon/Icon';
import { Segment, SegmentedControl } from '../../react/segmented-control/SegmentedControl';
import { useMessages } from '../../react/messages/Messages';
import type { Strings } from '../../react/messages/catalogue';
import { cx } from '../../react/shared';
import { Heading, Text } from '../../react/text/Text';
import { RevealGroup } from '../reveal/Reveal';
import { Section, SectionHeader, type SectionProps } from '../section/Section';
import type { SectionHeading } from '../feature-grid/FeatureGrid';
import { usePrice, type BillingPeriod, type PeriodPrice } from './price';

export type { BillingPeriod } from './price';

export interface PricingPlan {
  id: string;
  name: string;
  /** Who it is for, in a sentence. */
  description?: string;
  /**
   * The price per month for each billing period, or text when there is no
   * figure: "Custom", "Free".
   */
  price: PeriodPrice | string;
  /** What the price is per: "per seat / month". */
  unit?: string;
  /** What is included. Lead with what the previous plan lacks. */
  features: readonly string[];
  /** A line above the features: "Everything in Team, and". */
  featuresLabel?: string;
  action: { label: string; href: string };
  /** The plan to steer people to. One per table. */
  featured?: boolean;
  /** A short tag on the featured plan: "Most popular". */
  badge?: string;
}

export interface PricingTableProps extends Omit<SectionProps, 'title' | 'children'>, Partial<SectionHeading> {
  plans: readonly PricingPlan[];
  /** An ISO 4217 code. Prices are formatted for the reader's locale. */
  currency?: string;
  defaultPeriod?: BillingPeriod;
  /** Called when the reader changes the billing period. */
  onPeriodChange?: (period: BillingPeriod) => void;
  /** The names of the two billing periods, and of the control that chooses between them. */
  labels?: { period?: string; monthly?: string; yearly?: string; saving?: string };
  /** Translate what this one says itself. For a whole app, pass `messages` to the `DesignProvider`. */
  strings?: Strings<'pricingTable'>;
  /** Small print under the table: tax, currency, terms. */
  note?: ReactNode;
}

/**
 * Plans side by side, with a choice of monthly or yearly billing.
 *
 * The billing choice is a `SegmentedControl`: arrow keys move between the two and
 * the prices follow at once. Each plan is an article with its own heading,
 * so the table can be read plan by plan, and each plan's button is
 * described by its plan's name. One plan may be `featured`: it carries the
 * page's single solid call to action.
 */
export function PricingTable({
  overline,
  index,
  title,
  lead,
  align,
  plans,
  currency = 'USD',
  defaultPeriod = 'yearly',
  onPeriodChange,
  labels,
  strings,
  note,
  className,
  ...rest
}: PricingTableProps) {
  const titleId = useId();
  const [period, setPeriod] = useState<BillingPeriod>(defaultPeriod);
  const price = usePrice(currency);
  const text = { ...useMessages('pricingTable', strings), saving: undefined, ...labels };
  const hasPeriods = plans.some((plan) => typeof plan.price !== 'string' && plan.price.monthly !== plan.price.yearly);

  return (
    <Section {...rest} aria-labelledby={title != null ? titleId : undefined} className={cx('able-Pricing', className)}>
      {title != null && <SectionHeader titleId={titleId} overline={overline} index={index} title={title} lead={lead} align={align} />}
      {hasPeriods && (
        <div className="able-Pricing-controls" data-align={align ?? 'start'}>
          <SegmentedControl
            aria-label={text.period}
            value={period}
            onChange={(value) => {
              setPeriod(value as BillingPeriod);
              onPeriodChange?.(value as BillingPeriod);
            }}
            className="able-Pricing-period"
          >
            <Segment value="monthly">{text.monthly}</Segment>
            <Segment value="yearly">
              <span className="able-Pricing-yearly">
                {text.yearly}
                {text.saving != null && <span className="able-Pricing-saving">{text.saving}</span>}
              </span>
            </Segment>
          </SegmentedControl>
        </div>
      )}
      <RevealGroup className="able-Pricing-plans able-Cells" data-count={Math.min(plans.length, 4)}>
        {plans.map((plan) => {
          const headingId = `${titleId}-${plan.id}`;
          const amount = price(plan.price, period);
          return (
            <article key={plan.id} aria-labelledby={headingId} className="able-Pricing-plan able-Cell" data-featured={plan.featured || undefined}>
              <div className="able-Pricing-head">
                <div className="able-Pricing-name">
                  <Heading id={headingId} level={3} role="headline">{plan.name}</Heading>
                  {plan.badge != null && <span className="able-Pricing-badge">{plan.badge}</span>}
                </div>
                {plan.description != null && <Text as="p" role="callout" tone="secondary">{plan.description}</Text>}
              </div>
              <p className="able-Pricing-price">
                {/* The figure holds the width of the widest period's price, so the
                    unit stays put when the period changes. */}
                <span className="able-Pricing-figure">
                  {/* Keyed, so a new figure is a new element and plays its entrance. */}
                  <span key={amount} className="able-Pricing-amount">{amount}</span>
                  {hasPeriods && typeof plan.price !== 'string' && (['monthly', 'yearly'] as const).map((other) => {
                    const ghost = price(plan.price, other);
                    return ghost === amount ? null : <span key={other} className="able-Pricing-amount" data-ghost aria-hidden="true">{ghost}</span>;
                  })}
                </span>
                {plan.unit != null && <span className="able-Pricing-unit">{plan.unit}</span>}
              </p>
              <ButtonLink href={plan.action.href} variant={plan.featured ? 'solid' : 'outline'} fullWidth aria-describedby={headingId}>
                {plan.action.label}
              </ButtonLink>
              <div className="able-Pricing-features">
                {plan.featuresLabel != null && <p className="able-Pricing-features-label">{plan.featuresLabel}</p>}
                <ul className="able-Pricing-list">
                  {plan.features.map((feature) => (
                    <li key={feature}>
                      <Icon name="check" size="small" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          );
        })}
      </RevealGroup>
      {note != null && <Text as="p" role="footnote" tone="secondary" align={align} className="able-Pricing-note">{note}</Text>}
    </Section>
  );
}
