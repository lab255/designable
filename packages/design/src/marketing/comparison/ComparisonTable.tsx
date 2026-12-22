'use client';

import { useId, useState, type CSSProperties, type ReactNode } from 'react';
import { Badge } from '../../react/badge/Badge';
import { ButtonLink } from '../../react/button/Button';
import { Icon } from '../../react/icon/Icon';
import { ListBoxItem } from '../../react/listbox/ListBox';
import { Segment, SegmentedControl } from '../../react/segmented-control/SegmentedControl';
import { Select } from '../../react/select/Select';
import { useMessages } from '../../react/messages/Messages';
import type { Strings } from '../../react/messages/catalogue';
import { cx } from '../../react/shared';
import { Text } from '../../react/text/Text';
import type { SectionHeading } from '../feature-grid/FeatureGrid';
import { usePrice, type BillingPeriod, type PeriodPrice } from '../pricing/price';
import { Section, SectionHeader, type SectionProps } from '../section/Section';
import { vars } from '../shared';

export interface ComparisonPlan {
  id: string;
  name: string;
  /** The price, as it should read ("$15", "Custom"), or the same monthly and yearly figures the `PricingTable` takes. */
  price?: ReactNode | PeriodPrice;
  /** What the price is per. */
  unit?: string;
  action?: { label: string; href: string };
  /** The plan to steer people to. Its column is tinted from top to bottom. */
  featured?: boolean;
  /** A word on the featured plan: "Most teams". */
  badge?: string;
}

export interface ComparisonRow {
  feature: string;
  /** A line under the feature, when its name is not enough. */
  description?: string;
  /**
   * What each plan offers, by plan `id`. `true` and `false` are drawn as
   * included and not included; anything else is shown as it is. A plan left
   * out is not included.
   */
  values: Readonly<Record<string, ReactNode>>;
}

export interface ComparisonGroup {
  title: string;
  rows: readonly ComparisonRow[];
}

export interface ComparisonTableProps extends Omit<SectionProps, 'title' | 'children'>, Partial<SectionHeading> {
  /** Two to four plans, in the order of the pricing above. */
  plans: readonly ComparisonPlan[];
  groups: readonly ComparisonGroup[];
  /** Names the table. */
  caption: string;
  /** Which figure to show for a plan priced by period. Keep it in step with a `PricingTable` through its `onPeriodChange`. */
  period?: BillingPeriod;
  /** An ISO 4217 code, for plans priced by period. */
  currency?: string;
  /** The plan shown first where there is room for only one. Defaults to the featured plan. */
  defaultPlan?: string;
  /** Called when the reader switches plan in the one-plan layout. */
  onPlanChange?: (id: string) => void;
  /** How far from the top the plan names stick: the height of whatever is pinned above. Defaults to a `SiteHeader`. */
  stickyOffset?: string;
  /** Your own words for this table. */
  labels?: Strings<'comparisonTable'>;
  /** Translate what this one says itself. For a whole app, pass `messages` to the `DesignProvider`. */
  strings?: Strings<'comparisonTable'>;
}

/**
 * Every feature against every plan, for the reader who has narrowed it down
 * and wants to be sure. Put it after a `PricingTable`.
 *
 * It is a real table: plans are column headers, features are row headers,
 * groups head their rows, so a screen reader reads each cell with its plan
 * and its feature. The plans stay in view while the rows scroll. Where the
 * columns no longer fit it shows one plan at a time, with a control to
 * switch that stays in view instead; it never scrolls sideways. Without
 * JavaScript that control could not work, so every plan is stacked under
 * each feature.
 */
export function ComparisonTable({
  overline, index, title, lead, align, plans, groups, caption, period = 'yearly', currency = 'USD', defaultPlan, onPlanChange, stickyOffset, labels, strings, className, style, ...rest
}: ComparisonTableProps) {
  const titleId = useId();
  const text = { ...useMessages('comparisonTable', strings), ...labels };
  const price = usePrice(currency);
  const [chosen, setChosen] = useState(defaultPlan ?? (plans.find((plan) => plan.featured) ?? plans[0])?.id);
  const shown = plans.some((plan) => plan.id === chosen) ? chosen : plans[0]?.id;
  const choose = (id: string) => {
    setChosen(id);
    onPlanChange?.(id);
  };
  // Segments share a phone's width: past three, or with long names, they would be cut short.
  const segmented = plans.length <= 3 && plans.every((plan) => plan.name.length <= 10);

  const cell = (plan: ComparisonPlan) => ({
    'data-featured': plan.featured || undefined,
    'data-shown': plan.id === shown || undefined,
  });
  const value = (content: ReactNode) => {
    if (content === true || content === false || content == null) {
      return (
        <span className="able-Comparison-mark" data-included={content === true || undefined}>
          <Icon name={content === true ? 'check' : 'remove'} label={content === true ? text.included : text.notIncluded} />
        </span>
      );
    }
    // Isolated, so that "8 kHz" keeps its order in a right-to-left table.
    return typeof content === 'string' ? <bdi>{content}</bdi> : content;
  };

  return (
    <Section
      {...rest}
      aria-labelledby={title != null ? titleId : undefined}
      aria-label={title == null ? caption : undefined}
      className={cx('able-Comparison', className)}
      data-count={Math.min(plans.length, 4)}
      style={vars(style as CSSProperties | undefined, { '--able-_top': stickyOffset })}
    >
      {title != null && <SectionHeader titleId={titleId} overline={overline} index={index} title={title} lead={lead} align={align} />}
      <div className="able-Comparison-switcher">
        {segmented ? (
          <SegmentedControl aria-label={text.switcher} fullWidth value={shown} onChange={choose}>
            {plans.map((plan) => <Segment key={plan.id} value={plan.id}>{plan.name}</Segment>)}
          </SegmentedControl>
        ) : (
          <Select aria-label={text.switcher} selectedKey={shown} onSelectionChange={(key) => choose(String(key))}>
            {plans.map((plan) => <ListBoxItem key={plan.id} id={plan.id}>{plan.name}</ListBoxItem>)}
          </Select>
        )}
      </div>
      <table className="able-Comparison-table">
        <caption className="able-visually-hidden">{caption}</caption>
        <thead className="able-Comparison-head">
          <tr>
            <th scope="col" className="able-Comparison-corner"><span className="able-visually-hidden">{text.feature}</span></th>
            {plans.map((plan) => (
              <th key={plan.id} scope="col" className="able-Comparison-plan" {...cell(plan)}>
                <div className="able-Comparison-planBody">
                  <span className="able-Comparison-name">
                    {plan.name}
                    {plan.badge != null && <Badge tone="accent">{plan.badge}</Badge>}
                  </span>
                  {plan.price != null && (
                    <span className="able-Comparison-price">
                      {/* The figure holds the width of the widest period's price, so
                          nothing moves when the period changes. */}
                      <span className="able-Comparison-figure">
                        <span className="able-Comparison-amount">{price(plan.price, period)}</span>
                        {(['monthly', 'yearly'] as const).map((other) => {
                          const ghost = price(plan.price, other);
                          return ghost === price(plan.price, period) ? null : (
                            <span key={other} className="able-Comparison-amount" data-ghost aria-hidden="true">{ghost}</span>
                          );
                        })}
                      </span>
                      {plan.unit != null && <Text role="footnote" tone="secondary">{plan.unit}</Text>}
                    </span>
                  )}
                  {plan.action && (
                    <ButtonLink href={plan.action.href} size="small" fullWidth variant={plan.featured ? 'solid' : 'outline'} className="able-Comparison-action">
                      {plan.action.label}
                    </ButtonLink>
                  )}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        {groups.map((group) => (
          <tbody key={group.title} className="able-Comparison-group">
            <tr>
              <th scope="rowgroup" className="able-Comparison-title">{group.title}</th>
              {/* Empty, so a featured plan's tint runs unbroken past the group's name. */}
              {plans.map((plan) => <td key={plan.id} className="able-Comparison-blank" {...cell(plan)} />)}
            </tr>
            {group.rows.map((row) => (
              <tr key={row.feature}>
                <th scope="row" className="able-Comparison-feature">
                  {row.feature}
                  {row.description != null && <span className="able-Comparison-description">{row.description}</span>}
                </th>
                {plans.map((plan) => (
                  <td key={plan.id} className="able-Comparison-value" data-plan={plan.name} {...cell(plan)}>{value(row.values[plan.id])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </Section>
  );
}
