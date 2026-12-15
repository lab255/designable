'use client';

import type { ComponentPropsWithRef, ReactNode } from 'react';
import { useLocale } from 'react-aria-components';
import { Badge } from '../../react/badge/Badge';
import { useMessages } from '../../react/messages/Messages';
import type { Strings } from '../../react/messages/catalogue';
import { cx } from '../../react/shared';
import { ProseHeading } from '../prose/Prose';

export type ChangeKind = 'added' | 'changed' | 'fixed' | 'removed' | 'security' | 'breaking';

export interface Change {
  kind: ChangeKind;
  /** What changed, from the reader's side: "Traces can be exported as CSV". */
  description: ReactNode;
}

export interface ChangelogEntryProps extends Omit<ComponentPropsWithRef<'article'>, 'title' | 'id'> {
  /** The fragment the release is linked by, such as `v4-2`. */
  id: string;
  /** What the release is about, in a few words. */
  title: string;
  version?: string;
  /** The release date, as `YYYY-MM-DD`. It is written out for the reader's locale. */
  date: string;
  /** The changes, the most consequential first. Anything that breaks comes before everything else. */
  changes?: readonly Change[];
  /** Your own names for the kinds. */
  kindLabels?: Partial<Record<ChangeKind, string>>;
  /** Translate what this one says itself. For a whole app, pass `messages` to the `DesignProvider`. */
  strings?: Strings<'changelog'>;
  /** The heading's level: 2 on a changelog page of its own. */
  level?: 2 | 3;
  /** A `Prose` with the story behind the release. */
  children?: ReactNode;
}

/**
 * One release in a changelog: when, what it is about, and what changed.
 * Every change carries its kind as a word, in a column of its own, so the
 * list can be scanned for fixes or for what will break. Where there is room
 * the version and date stay beside the entry while it is read.
 */
export function ChangelogEntry({ id, title, version, date, changes = [], kindLabels, strings, level = 2, className, children, ...rest }: ChangelogEntryProps) {
  const m = useMessages('changelog', strings);
  const { locale } = useLocale();
  // A calendar date has no time zone: read it and write it in the same one.
  const written = new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
  const names: Record<ChangeKind, string> = { ...m, ...kindLabels };
  return (
    <article {...rest} aria-labelledby={id} className={cx('able-ChangelogEntry', className)}>
      <div className="able-ChangelogEntry-grid">
        <div className="able-ChangelogEntry-when">
          {version != null && <span className="able-ChangelogEntry-version">{version}</span>}
          <time dateTime={date} className="able-ChangelogEntry-date">{written}</time>
        </div>
        <div className="able-ChangelogEntry-what">
          <ProseHeading id={id} level={level} className="able-ChangelogEntry-heading">{title}</ProseHeading>
          {children}
          {changes.length > 0 && (
            <ul className="able-ChangelogEntry-changes">
              {changes.map((change, index) => (
                <li key={index} className="able-ChangelogEntry-change">
                  <span><Badge tone={change.kind === 'breaking' ? 'warning' : 'neutral'}>{names[change.kind]}</Badge></span>
                  <div className="able-Prose">{change.description}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </article>
  );
}
