'use client';

import { useId, useRef, type ComponentPropsWithRef, type ReactNode } from 'react';
import { useLocale } from 'react-aria-components';
import { Icon } from '../../react/icon/Icon';
import { useMessages } from '../../react/messages/Messages';
import type { Strings } from '../../react/messages/catalogue';
import { cx } from '../../react/shared';
import { useOverflows } from '../useOverflows';

export type ProseProps = ComponentPropsWithRef<'div'>;

/**
 * Long-form writing: documentation, changelogs, legal pages. Put plain HTML
 * in it, from MDX, Markdown or by hand, and headings, paragraphs, lists,
 * tables, quotes, figures, `code`, `kbd` and footnotes are set for reading:
 * one measure, one vertical rhythm, the kit's type.
 *
 * Only unstyled elements are touched, so any component of the system can sit
 * between paragraphs. Start at `h2`: the page's `h1` belongs to its header.
 */
export function Prose({ className, ...rest }: ProseProps) {
  return <div {...rest} className={cx('able-Prose', className)} />;
}

export interface ProseHeadingProps extends Omit<ComponentPropsWithRef<'h2'>, 'id'> {
  /** The fragment the section is linked by. Keep it stable: people bookmark it. */
  id: string;
  level?: 2 | 3 | 4;
  /** The name of the link to this heading. It is read with the heading's own text: "Link to this section, Install the runtime". */
  linkLabel?: string;
  /** Translate what this one says itself. For a whole app, pass `messages` to the `DesignProvider`. */
  strings?: Strings<'prose'>;
}

/**
 * A heading that can be linked to. The link sits beside the heading, not
 * inside it, so the heading's name stays clean in a list of headings. It
 * shows on hover and on focus, and always where there is no hover.
 */
export function ProseHeading({ id, level = 2, linkLabel, strings, className, children, ...rest }: ProseHeadingProps) {
  const m = useMessages('prose', strings);
  const Tag = `h${level}` as 'h2';
  const linkId = useId();
  return (
    <div className={cx('able-ProseHeading', className)} data-level={level}>
      <Tag {...rest} id={id}>{children}</Tag>
      <a href={`#${id}`} id={linkId} aria-label={linkLabel ?? m.linkToSection} aria-labelledby={`${linkId} ${id}`} className="able-ProseHeading-link">
        <Icon name="link" size="small" />
      </a>
    </div>
  );
}

export interface ProseTableProps extends ComponentPropsWithRef<'table'> {
  /** What the table shows. Visible above it, and its name. */
  caption: ReactNode;
}

/**
 * A table of reference material inside `Prose`. When it is wider than the
 * column it scrolls in a region of its own, which the keyboard can reach;
 * the page never scrolls sideways.
 */
export function ProseTable({ caption, className, children, ...rest }: ProseTableProps) {
  const captionId = useId();
  const scroller = useRef<HTMLDivElement>(null);
  const overflows = useOverflows(scroller);
  return (
    <figure className={cx('able-ProseTable', className)}>
      <figcaption id={captionId} className="able-ProseTable-caption">{caption}</figcaption>
      <div
        ref={scroller}
        className="able-ProseTable-scroll"
        role={overflows ? 'region' : undefined}
        aria-labelledby={overflows ? captionId : undefined}
        tabIndex={overflows ? 0 : undefined}
      >
        <table {...rest} aria-labelledby={captionId}>{children}</table>
      </div>
    </figure>
  );
}

export interface FootnoteRefProps {
  /** Matches the `Footnote`'s `id`. */
  id: string;
  /** The number shown. */
  number: number;
  /** How the link is named: the number alone says nothing out of context. */
  label?: string;
  /** Translate what this one says itself. For a whole app, pass `messages` to the `DesignProvider`. */
  strings?: Strings<'prose'>;
}

/** The mark in the text that leads to a `Footnote`. */
export function FootnoteRef({ id, number, label, strings }: FootnoteRefProps) {
  const m = useMessages('prose', strings);
  const { locale } = useLocale();
  return (
    <sup className="able-FootnoteRef">
      <a href={`#${id}`} id={`${id}-ref`} aria-label={label != null ? `${label} ${number.toLocaleString(locale)}` : m.footnote(number, locale)}>{number.toLocaleString(locale)}</a>
    </sup>
  );
}

export interface FootnotesProps extends Omit<ComponentPropsWithRef<'section'>, 'title'> {
  title?: ReactNode;
  /** Translate what this one says itself. For a whole app, pass `messages` to the `DesignProvider`. */
  strings?: Strings<'prose'>;
  /** `Footnote`s, in the order their marks appear. */
  children: ReactNode;
}

/** The notes at the end of an article, numbered to match their marks. */
export function Footnotes({ title, strings, className, children, ...rest }: FootnotesProps) {
  const m = useMessages('prose', strings);
  const titleId = useId();
  return (
    <section {...rest} aria-labelledby={titleId} className={cx('able-Footnotes', className)}>
      <h2 id={titleId} className="able-Footnotes-title">{title ?? m.footnotes}</h2>
      <ol className="able-Footnotes-list">{children}</ol>
    </section>
  );
}

export interface FootnoteProps extends ComponentPropsWithRef<'li'> {
  id: string;
  /** The name of the link back to the mark in the text. */
  backLabel?: string;
  /** Translate what this one says itself. For a whole app, pass `messages` to the `DesignProvider`. */
  strings?: Strings<'prose'>;
}

/** One note, with a link back to where it was cited. */
export function Footnote({ id, backLabel, strings, className, children, ...rest }: FootnoteProps) {
  const m = useMessages('prose', strings);
  return (
    <li {...rest} id={id} className={cx('able-Footnote', className)}>
      {children}{' '}
      <a href={`#${id}-ref`} aria-label={backLabel ?? m.backToText} className="able-Footnote-back"><Icon name="return" size="small" data-flip="" /></a>
    </li>
  );
}
