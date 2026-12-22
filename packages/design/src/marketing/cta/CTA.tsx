'use client';

import { useId, type ReactNode } from 'react';
import { cx } from '../../react/shared';
import { Heading, Text } from '../../react/text/Text';
import { Reveal } from '../reveal/Reveal';
import { Section, type SectionProps } from '../section/Section';

export interface CTAProps extends Omit<SectionProps, 'title' | 'children'> {
  /** Pattern the band behind the call to action. A contained panel stays flat. */
  texture?: SectionProps['texture'];
  overline?: ReactNode;
  /** What to do next, as a headline. */
  title: ReactNode;
  /** One sentence of reassurance. */
  lead?: ReactNode;
  /** The call to action, and at most one quieter alternative. */
  actions: ReactNode;
  /** Small print under the actions. */
  note?: ReactNode;
  /**
   * - `band`: the full width of the page.
   * - `panel`: a contained block within the page's grid.
   */
  layout?: 'band' | 'panel';
  align?: 'start' | 'center';
}

/**
 * The page's closing ask: one headline, one action. Put it last, before
 * the footer. `tone="inverse"` turns it into a dark band (or panel), which
 * is usually what makes it read as the end of the page.
 */
export function CTA({ overline, title, lead, actions, note, layout = 'band', align = 'center', tone = 'plain', className, ...rest }: CTAProps) {
  const titleId = useId();
  const panel = layout === 'panel';
  return (
    <Section {...rest} tone={panel ? 'plain' : tone} aria-labelledby={titleId} className={cx('able-CTA', className)} data-layout={layout} data-align={align}>
      <Reveal className="able-CTA-body" data-tone={panel ? tone : undefined} data-able-inverse={panel && tone === 'inverse' ? '' : undefined}>
        <div className="able-CTA-copy">
          {overline != null && <p className="able-CTA-overline">{overline}</p>}
          <Heading id={titleId} level={2} role="display2" className="able-CTA-title">{title}</Heading>
          {lead != null && <Text role="lead" tone="secondary" className="able-CTA-lead">{lead}</Text>}
        </div>
        <div className="able-CTA-side">
          <div className="able-CTA-actions">{actions}</div>
          {note != null && <Text as="p" role="footnote" tone="secondary">{note}</Text>}
        </div>
      </Reveal>
    </Section>
  );
}
