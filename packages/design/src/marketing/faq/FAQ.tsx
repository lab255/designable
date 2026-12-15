'use client';

import { useId, type ReactNode } from 'react';
import { Accordion } from '../../react/accordion/Accordion';
import { Disclosure } from '../../react/disclosure/Disclosure';
import { cx } from '../../react/shared';
import { Reveal } from '../reveal/Reveal';
import { Section, SectionHeader, type SectionProps } from '../section/Section';
import type { SectionHeading } from '../feature-grid/FeatureGrid';

export interface FAQProps extends Omit<SectionProps, 'title'>, SectionHeading {
  /** `FAQItem`s. */
  children: ReactNode;
  /** Something to do if the answer is not here: a link to support. */
  actions?: ReactNode;
  /** Let several answers stay open at once. On by default: people compare answers. */
  allowsMultiple?: boolean;
  /** The ids of the questions that start open. */
  defaultExpanded?: Iterable<string>;
}

/**
 * Questions and their answers. Each question is a heading and a button:
 * Tab moves between questions, Enter or Space opens one, and the answers
 * stay in the page for search and for find-in-page. When there is room the
 * title stands beside the questions and stays in view while they scroll.
 */
export function FAQ({ overline, index, title, lead, align, actions, allowsMultiple = true, defaultExpanded, className, children, ...rest }: FAQProps) {
  const titleId = useId();
  return (
    <Section {...rest} aria-labelledby={titleId} className={cx('able-FAQ', className)} data-align={align ?? 'start'}>
      <div className="able-FAQ-layout">
        <SectionHeader titleId={titleId} overline={overline} index={index} title={title} lead={lead} align={align} actions={actions} className="able-FAQ-header" />
        <Reveal className="able-FAQ-body">
          <Accordion allowsMultipleExpanded={allowsMultiple} defaultExpandedKeys={defaultExpanded} className="able-FAQ-list">
            {children}
          </Accordion>
        </Reveal>
      </div>
    </Section>
  );
}

export interface FAQItemProps {
  /** Identifies the item, for `defaultExpanded`. */
  id?: string;
  question: ReactNode;
  /** The answer. Keep it to a short paragraph or two. */
  children: ReactNode;
  className?: string;
}

/** One question and its answer: a `Disclosure`, set larger. */
export function FAQItem({ id, question, className, children }: FAQItemProps) {
  return (
    <Disclosure id={id} title={question} level={3} className={cx('able-FAQ-item', className)}>
      <div className="able-FAQ-answer">{children}</div>
    </Disclosure>
  );
}
