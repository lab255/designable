'use client';

import { useId, type ComponentPropsWithRef, type ReactNode } from 'react';
import { useMessages } from '../../react/messages/Messages';
import type { Strings } from '../../react/messages/catalogue';
import { cx } from '../../react/shared';
import { Reveal, RevealGroup } from '../reveal/Reveal';
import { Section, SectionHeader, type SectionProps } from '../section/Section';
import type { SectionHeading } from '../feature-grid/FeatureGrid';

interface QuoteOwnProps {
  /** What they said, without quotation marks: the component sets them. */
  children: ReactNode;
  /** Who said it. */
  author: string;
  /** Their role and company: "Head of Platform, Halden". */
  role?: ReactNode;
  /** A portrait. Without one, their initials are shown. */
  avatar?: ReactNode;
  /** A company logo shown opposite the attribution. */
  logo?: ReactNode;
}

export interface QuoteProps extends Omit<ComponentPropsWithRef<'figure'>, 'children' | 'role'>, QuoteOwnProps {
  /** `featured` is one large quote on its own; `card` is one of several. */
  size?: 'card' | 'featured';
}

function initials(name: string): string {
  const words = name.trim().split(/\s+/);
  return ((words[0]?.[0] ?? '') + (words.length > 1 ? words[words.length - 1]?.[0] ?? '' : '')).toUpperCase();
}

/**
 * A quotation with its attribution, marked up as a figure with a
 * blockquote and a caption so it is read as one.
 */
export function Quote({ children, author, role, avatar, logo, size = 'card', className, ...rest }: QuoteProps) {
  return (
    <figure {...rest} className={cx('able-Quote', className)} data-size={size}>
      <blockquote className="able-Quote-text">
        <p>{children}</p>
      </blockquote>
      <figcaption className="able-Quote-caption">
        <span className="able-Quote-avatar" aria-hidden="true">{avatar ?? initials(author)}</span>
        <span className="able-Quote-who">
          <span className="able-Quote-author">{author}</span>
          {role != null && <span className="able-Quote-role">{role}</span>}
        </span>
        {logo != null && <span className="able-Quote-logo">{logo}</span>}
      </figcaption>
    </figure>
  );
}

export interface TestimonialProps extends Omit<SectionProps, 'children' | 'role'>, QuoteOwnProps {
  /** Names the section for assistive technology. */
  label?: string;
  /** Translate what this one says itself. For a whole app, pass `messages` to the `DesignProvider`. */
  strings?: Strings<'testimonial'>;
}

/** One customer's words, large, in a section of their own. */
export function Testimonial({ children, author, role, avatar, logo, label, strings, width = 'narrow', className, ...rest }: TestimonialProps) {
  const m = useMessages('testimonial', strings);
  return (
    <Section {...rest} width={width} aria-label={label ?? m.one} className={cx('able-Testimonial', className)}>
      <Reveal>
        <Quote size="featured" author={author} role={role} avatar={avatar} logo={logo}>{children}</Quote>
      </Reveal>
    </Section>
  );
}

export interface TestimonialsProps extends Omit<SectionProps, 'title'>, Partial<SectionHeading> {
  /** `Quote`s. */
  children: ReactNode[];
  /** Names the section when there is no visible title. */
  label?: string;
  /** Translate what this one says itself. For a whole app, pass `messages` to the `DesignProvider`. */
  strings?: Strings<'testimonial'>;
}

/** Several customers' words, as a wall of cards that flows into as many columns as fit. */
export function Testimonials({ overline, index, title, lead, align, label, strings, className, children, ...rest }: TestimonialsProps) {
  const m = useMessages('testimonial', strings);
  const titleId = useId();
  return (
    <Section
      {...rest}
      aria-labelledby={title != null ? titleId : undefined}
      aria-label={title == null ? label ?? m.many : undefined}
      className={cx('able-Testimonials', className)}
    >
      {title != null && <SectionHeader titleId={titleId} overline={overline} index={index} title={title} lead={lead} align={align} />}
      <RevealGroup as="ul" className="able-Testimonials-list able-Cells">
        {children.map((quote, at) => <li key={at} className="able-Testimonials-item able-Cell">{quote}</li>)}
      </RevealGroup>
    </Section>
  );
}
