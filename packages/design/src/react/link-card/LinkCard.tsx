'use client';

import type { ComponentPropsWithRef, ReactNode } from 'react';
import { Link } from 'react-aria-components';
import { Surface } from '../surface/Surface';
import { Heading, Text } from '../text/Text';
import { cx } from '../shared';

export interface LinkCardProps extends Omit<ComponentPropsWithRef<'div'>, 'title' | 'children'> {
  href: string;
  /** What the link leads to. These words alone are the link's accessible name. */
  title: string;
  /** The title's place in the page's outline, 1 to 6. */
  level?: 1 | 2 | 3 | 4 | 5 | 6;
  description?: ReactNode;
  /** A picture above the words, or beside them with `layout="row"`. Hidden from assistive technology. */
  media?: ReactNode;
  layout?: 'column' | 'row';
  target?: string;
  rel?: string;
}

/**
 * A whole card that is one link: press anywhere on it. The link itself is the
 * title, so it is read once and briefly, and it takes one stop with Tab. Put
 * no other link or button inside; for a card with actions, use `Surface`.
 */
export function LinkCard({
  href, title, level = 3, description, media, layout = 'column', target, rel, className, ...rest
}: LinkCardProps) {
  return (
    <Surface {...rest} variant="raised" padding="none" interactive className={cx('able-LinkCard', className)} data-layout={layout}>
      {media != null && <div className="able-LinkCard-media" aria-hidden="true">{media}</div>}
      <div className="able-LinkCard-words">
        <Heading level={level} role="headline">
          <Link className="able-LinkCard-link" href={href} target={target} rel={rel}>
            {title}
            <span className="able-LinkCard-cover" />
          </Link>
        </Heading>
        {description != null && <Text as="div" role="callout" tone="secondary">{description}</Text>}
      </div>
    </Surface>
  );
}
