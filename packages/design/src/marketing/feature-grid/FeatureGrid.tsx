'use client';

import { useId, type ComponentPropsWithRef, type ReactNode } from 'react';
import { Icon, type IconName } from '../../react/icon/Icon';
import { cx } from '../../react/shared';
import { Heading, Text } from '../../react/text/Text';
import { RevealGroup } from '../reveal/Reveal';
import { Section, SectionHeader, type SectionHeaderProps, type SectionProps } from '../section/Section';

/** The props every titled section shares: its header, passed straight through. */
export type SectionHeading = Pick<SectionHeaderProps, 'overline' | 'index' | 'title' | 'lead' | 'align'>;

export interface FeatureGridProps extends Omit<SectionProps, 'title'>, Partial<SectionHeading> {
  /** `Feature`s. */
  children: ReactNode;
  /** Columns when there is room. Fewer are used as the section narrows. */
  columns?: 2 | 3 | 4;
}

/**
 * A grid of short, parallel points: what the product does, at a glance.
 * Three to six features, each a few words and a sentence. A technical kit
 * rules the grid; a friendly kit sets each point on a card.
 */
export function FeatureGrid({ overline, index, title, lead, align, columns = 3, className, children, ...rest }: FeatureGridProps) {
  const titleId = useId();
  return (
    <Section {...rest} aria-labelledby={title != null ? titleId : undefined} className={cx('able-FeatureGrid', className)}>
      {title != null && <SectionHeader titleId={titleId} overline={overline} index={index} title={title} lead={lead} align={align} />}
      <RevealGroup as="ul" className="able-FeatureGrid-list able-Cells" data-columns={columns}>
        {children}
      </RevealGroup>
    </Section>
  );
}

export interface FeatureProps extends Omit<ComponentPropsWithRef<'li'>, 'title'> {
  /** An icon from the system set, or any node. */
  icon?: IconName | ReactNode;
  title: ReactNode;
  /** One or two sentences. */
  children?: ReactNode;
}

/** One point in a `FeatureGrid`. */
export function Feature({ icon, title, className, children, ...rest }: FeatureProps) {
  return (
    <li {...rest} className={cx('able-Feature', 'able-Cell', className)}>
      {icon != null && (
        <span className="able-Feature-icon" aria-hidden="true">
          {typeof icon === 'string' ? <Icon name={icon as IconName} /> : icon}
        </span>
      )}
      <Heading level={3} role="headline" className="able-Feature-title">{title}</Heading>
      {children != null && <Text as="p" role="body" tone="secondary" className="able-Feature-body">{children}</Text>}
    </li>
  );
}
