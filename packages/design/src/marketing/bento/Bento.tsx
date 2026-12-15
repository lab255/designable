'use client';

import { useId, type ComponentPropsWithRef, type ReactNode } from 'react';
import { cx } from '../../react/shared';
import { Heading, Text } from '../../react/text/Text';
import { RevealGroup } from '../reveal/Reveal';
import { Section, SectionHeader, type SectionProps } from '../section/Section';
import type { SectionHeading } from '../feature-grid/FeatureGrid';

export interface BentoProps extends Omit<SectionProps, 'title'>, Partial<SectionHeading> {
  /** `BentoCell`s. Their spans should fill each row of six columns. */
  children: ReactNode;
}

/**
 * A mosaic of unequal cells, each one idea with its own small picture.
 * Use it when the points differ in weight: give the main one the widest
 * cell. The grid has six columns when wide, two at mid width and one when
 * narrow.
 */
export function Bento({ overline, index, title, lead, align, className, children, ...rest }: BentoProps) {
  const titleId = useId();
  return (
    <Section {...rest} aria-labelledby={title != null ? titleId : undefined} className={cx('able-Bento', className)}>
      {title != null && <SectionHeader titleId={titleId} overline={overline} index={index} title={title} lead={lead} align={align} />}
      <RevealGroup as="ul" className="able-Bento-grid able-Cells">{children}</RevealGroup>
    </Section>
  );
}

export interface BentoCellProps extends Omit<ComponentPropsWithRef<'li'>, 'title'> {
  /** Columns of six to span when wide. */
  span?: 2 | 3 | 4 | 6;
  /** Rows to span when wide. */
  rows?: 1 | 2;
  overline?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  /** The picture. It fills what the words leave and runs to the cell's edge. */
  children?: ReactNode;
}

/** One cell of a `Bento`: a few words above a picture. */
export function BentoCell({ span = 2, rows = 1, overline, title, description, className, children, ...rest }: BentoCellProps) {
  return (
    <li {...rest} className={cx('able-BentoCell', 'able-Cell', className)} data-span={span} data-rows={rows}>
      <div className="able-BentoCell-copy">
        {overline != null && <p className="able-BentoCell-overline">{overline}</p>}
        <Heading level={3} role="title3" className="able-BentoCell-title">{title}</Heading>
        {description != null && <Text as="p" role="body" tone="secondary">{description}</Text>}
      </div>
      {children != null && <div className="able-BentoCell-media">{children}</div>}
    </li>
  );
}
