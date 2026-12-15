'use client';

import type { ComponentPropsWithRef } from 'react';
import { Link } from 'react-aria-components';
import { Icon } from '../../react/icon/Icon';
import { cx } from '../../react/shared';

export interface PageLink {
  /** The page's title, as it appears in navigation. */
  title: string;
  href: string;
}

export interface PrevNextProps extends Omit<ComponentPropsWithRef<'nav'>, 'children'> {
  previous?: PageLink;
  next?: PageLink;
  /** The name of the navigation landmark. */
  label?: string;
  previousLabel?: string;
  nextLabel?: string;
}

/**
 * The way on from the end of an article: the pages before and after it, in
 * reading order. Leave one out on the first or last page; the other keeps
 * its side.
 */
export function PrevNext({ previous, next, label = 'More pages', previousLabel = 'Previous', nextLabel = 'Next', className, ...rest }: PrevNextProps) {
  return (
    <nav aria-label={label} {...rest} className={cx('able-PrevNext', className)}>
      <div className="able-PrevNext-links">
        {previous && (
          <Link href={previous.href} rel="prev" className="able-PrevNext-link" data-side="start">
            <Icon name="arrow-left" data-flip="" />
            <span className="able-PrevNext-copy">
              <span className="able-PrevNext-label">{previousLabel}</span>{' '}
              <span className="able-PrevNext-title">{previous.title}</span>
            </span>
          </Link>
        )}
        {next && (
          <Link href={next.href} rel="next" className="able-PrevNext-link" data-side="end">
            <span className="able-PrevNext-copy">
              <span className="able-PrevNext-label">{nextLabel}</span>{' '}
              <span className="able-PrevNext-title">{next.title}</span>
            </span>
            <Icon name="arrow-right" data-flip="" />
          </Link>
        )}
      </div>
    </nav>
  );
}
