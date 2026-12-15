'use client';

import type { ComponentPropsWithRef, ReactNode } from 'react';
import { Icon, type IconName } from '../../react/icon/Icon';
import { useMessages } from '../../react/messages/Messages';
import type { Strings } from '../../react/messages/catalogue';
import { cx } from '../../react/shared';

export interface CalloutProps extends Omit<ComponentPropsWithRef<'div'>, 'title'> {
  /**
   * - `note`: useful context a reader could skip.
   * - `tip`: a better way to do it.
   * - `warning`: something that will cost them if they miss it.
   */
  tone?: 'note' | 'tip' | 'warning';
  /** The word beside the icon. Defaults to the tone's own name. */
  label?: string;
  /** Translate what this one says itself. For a whole app, pass `messages` to the `DesignProvider`. */
  strings?: Strings<'callout'>;
  /** A few words after the label that say what it is about. */
  title?: ReactNode;
  children: ReactNode;
}

const icons = { note: 'info', tip: 'lightbulb', warning: 'warning' } as const satisfies Record<string, IconName>;

/**
 * An aside in an article. Its kind is an icon and a word as well as a
 * colour. It is part of the writing, so it is not announced as it appears:
 * for feedback about something that just happened, use `Banner`. One or two
 * to a page; more, and readers skip them all.
 */
export function Callout({ tone = 'note', label, title, strings, className, children, ...rest }: CalloutProps) {
  const m = useMessages('callout', strings);
  const name = label ?? m[tone];
  return (
    <div role="note" aria-label={name} {...rest} className={cx('able-Callout', className)} data-tone={tone}>
      <p className="able-Callout-label">
        <Icon name={icons[tone]} />
        <span>{name}</span>
        {title != null && <span className="able-Callout-title">{title}</span>}
      </p>
      <div className="able-Callout-body">{children}</div>
    </div>
  );
}
