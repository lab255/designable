import type { ComponentPropsWithRef, ReactNode } from 'react';
import { cx } from '../../react/shared';
import { Heading, Text } from '../../react/text/Text';

export interface ArticleProps extends Omit<ComponentPropsWithRef<'article'>, 'title'> {
  /** The page's `h1`. */
  title: ReactNode;
  /** A short label above the title, or `Breadcrumbs`. */
  overline?: ReactNode;
  /** One or two sentences that say what the page covers. */
  lead?: ReactNode;
  /** When it was updated, how long it takes, who wrote it. */
  meta?: ReactNode;
  /** A `Contents`. Beside the writing where there is room, above it where there is not. */
  contents?: ReactNode;
  /**
   * `prose` holds everything to a reading measure. `wide` lets the body use
   * the page, for a changelog whose entries set their own.
   */
  width?: 'prose' | 'wide';
  /** What follows the writing: a `PrevNext`, a way to give feedback. */
  footer?: ReactNode;
  /** The writing: a `Prose`. */
  children: ReactNode;
}

/**
 * The skeleton of a page that is read: a title, writing at a comfortable
 * measure, a list of what is on the page, and the way on. Put it in a
 * `Container` inside the page's `main`, beside a section's navigation if
 * there is one; it responds to the room it is given.
 */
export function Article({ title, overline, lead, meta, contents, width = 'prose', footer, className, children, ...rest }: ArticleProps) {
  return (
    <article {...rest} className={cx('able-Article', className)} data-width={width}>
      <div className="able-Article-grid">
        <div className="able-Article-header">
          {typeof overline === 'string' ? <p className="able-Article-overline">{overline}</p> : overline}
          <Heading level={1} role="display3">{title}</Heading>
          {lead != null && <Text role="lead" tone="secondary">{lead}</Text>}
          {meta != null && <Text as="div" role="footnote" tone="secondary">{meta}</Text>}
        </div>
        {contents != null && <div className="able-Article-contents">{contents}</div>}
        <div className="able-Article-body">{children}</div>
        {footer != null && <div className="able-Article-footer">{footer}</div>}
      </div>
    </article>
  );
}
