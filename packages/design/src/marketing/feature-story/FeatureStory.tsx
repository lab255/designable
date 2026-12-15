'use client';

import { Children, createContext, useContext, useId, type ComponentPropsWithRef, type ReactNode } from 'react';
import { cx } from '../../react/shared';
import { Heading, Text } from '../../react/text/Text';
import { Reveal, RevealGroup } from '../reveal/Reveal';
import { Section, SectionHeader, type SectionProps } from '../section/Section';
import type { SectionHeading } from '../feature-grid/FeatureGrid';

const StoryIndex = createContext(0);

export interface FeatureStoryProps extends Omit<SectionProps, 'title'>, Partial<SectionHeading> {
  /** `StoryChapter`s, in the order the story is told. */
  children: ReactNode;
}

/**
 * A feature told in chapters: words on one side, a picture on the other,
 * swapping sides as you go down. Each chapter arrives as it is scrolled
 * to, the picture from its own edge. Use it for the two or three things
 * that deserve a paragraph and a picture, not for a list.
 */
export function FeatureStory({ overline, index, title, lead, align, className, children, ...rest }: FeatureStoryProps) {
  const titleId = useId();
  return (
    <Section {...rest} aria-labelledby={title != null ? titleId : undefined} className={cx('able-FeatureStory', className)}>
      {title != null && <SectionHeader titleId={titleId} overline={overline} index={index} title={title} lead={lead} align={align} />}
      <div className="able-FeatureStory-chapters">
        {Children.map(children, (child, position) => (
          <StoryIndex.Provider value={position}>{child}</StoryIndex.Provider>
        ))}
      </div>
    </Section>
  );
}

export interface StoryChapterProps extends Omit<ComponentPropsWithRef<'article'>, 'title'> {
  overline?: ReactNode;
  title: ReactNode;
  /** The paragraph. */
  children?: ReactNode;
  /** Short supporting points, shown as a list under the paragraph. */
  points?: readonly ReactNode[];
  /** A link or button to go deeper. */
  action?: ReactNode;
  /** The picture: a `MediaFrame`, a `DeviceFrame`, an image. */
  media: ReactNode;
}

/** One chapter of a `FeatureStory`. Odd chapters put the picture after the words; even ones before. */
export function StoryChapter({ overline, title, points, action, media, className, children, ...rest }: StoryChapterProps) {
  const position = useContext(StoryIndex);
  const flipped = position % 2 === 1;
  return (
    <article {...rest} className={cx('able-StoryChapter', className)} data-flipped={flipped || undefined}>
      <RevealGroup className="able-StoryChapter-copy">
        <p className="able-StoryChapter-overline">
          <span className="able-StoryChapter-index" aria-hidden="true">{String(position + 1).padStart(2, '0')}</span>
          {overline != null && <span>{overline}</span>}
        </p>
        <Heading level={3} role="title1" className="able-StoryChapter-title">{title}</Heading>
        {children != null && <Text as="p" role="lead" tone="secondary">{children}</Text>}
        {points != null && points.length > 0 && (
          <ul className="able-StoryChapter-points">
            {points.map((point, at) => <li key={at}>{point}</li>)}
          </ul>
        )}
        {action != null && <div className="able-StoryChapter-action">{action}</div>}
      </RevealGroup>
      <Reveal from={flipped ? 'start' : 'end'} className="able-StoryChapter-media">{media}</Reveal>
    </article>
  );
}
