import type { ComponentPropsWithRef, ReactNode } from 'react';
import { Icon, type IconName } from '../../react/icon/Icon';
import { cx } from '../../react/shared';

export interface CalloutProps extends Omit<ComponentPropsWithRef<'div'>, 'title'> {
  /**
   * - `note`: useful context a reader could skip.
   * - `tip`: a better way to do it.
   * - `warning`: something that will cost them if they miss it.
   */
  tone?: 'note' | 'tip' | 'warning';
  /** The word beside the icon. Defaults to the tone's own name; pass one to translate it. */
  label?: string;
  /** A few words after the label that say what it is about. */
  title?: ReactNode;
  children: ReactNode;
}

const tones = {
  note: { icon: 'info', label: 'Note' },
  tip: { icon: 'lightbulb', label: 'Tip' },
  warning: { icon: 'warning', label: 'Warning' },
} as const satisfies Record<string, { icon: IconName; label: string }>;

/**
 * An aside in an article. Its kind is an icon and a word as well as a
 * colour. It is part of the writing, so it is not announced as it appears:
 * for feedback about something that just happened, use `Banner`. One or two
 * to a page; more, and readers skip them all.
 */
export function Callout({ tone = 'note', label, title, className, children, ...rest }: CalloutProps) {
  const { icon, label: word } = tones[tone];
  const name = label ?? word;
  return (
    <div role="note" aria-label={name} {...rest} className={cx('able-Callout', className)} data-tone={tone}>
      <p className="able-Callout-label">
        <Icon name={icon} />
        <span>{name}</span>
        {title != null && <span className="able-Callout-title">{title}</span>}
      </p>
      <div className="able-Callout-body">{children}</div>
    </div>
  );
}
