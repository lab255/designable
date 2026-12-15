'use client';

import { useEffect, useId, useRef, useState, type ComponentPropsWithRef } from 'react';
import { Button, Link } from 'react-aria-components';
import { Icon } from '../../react/icon/Icon';
import { useMessages } from '../../react/messages/Messages';
import type { Strings } from '../../react/messages/catalogue';
import { cx } from '../../react/shared';
import { useMergedRef } from '../shared';
import { useScrollSpy } from './useScrollSpy';

export interface ContentsItem {
  /** The `id` of the heading it leads to. */
  id: string;
  label: string;
  /** The heading's level. Deeper levels are indented. */
  level?: 2 | 3;
}

export interface ContentsProps extends Omit<ComponentPropsWithRef<'nav'>, 'children'> {
  /** The page's headings, in order. */
  items: readonly ContentsItem[];
  /** The list's title and the landmark's name. */
  label?: string;
  /** Translate what this one says itself. For a whole app, pass `messages` to the `DesignProvider`. */
  strings?: Strings<'contents'>;
}

/**
 * What is on this page. It marks the section being read as you scroll, with
 * `aria-current` and a bar, and never moves focus or announces anything
 * while it does. Where there is no room beside the writing it folds into
 * one line that opens on request, and closes once you have chosen.
 */
export function Contents({ items, label: ownLabel, strings, className, ref, ...rest }: ContentsProps) {
  const m = useMessages('contents', strings);
  const label = ownLabel ?? m.label;
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [current, choose] = useScrollSpy(items.map((item) => item.id));
  const own = useRef<HTMLElement>(null);

  // A long list scrolls by itself: keep the marked item in its view, and
  // leave the page where the reader put it.
  useEffect(() => {
    const nav = own.current;
    if (!nav || nav.scrollHeight <= nav.clientHeight || nav.contains(document.activeElement)) return;
    const link = nav.querySelector<HTMLElement>('[aria-current]');
    if (!link) return;
    const box = nav.getBoundingClientRect();
    const at = link.getBoundingClientRect();
    if (at.top < box.top || at.bottom > box.bottom) nav.scrollTop += at.top - box.top - (box.height - at.height) / 2;
  }, [current]);

  return (
    <nav {...rest} ref={useMergedRef(own, ref)} aria-label={label} className={cx('able-Contents', className)} data-open={open || undefined}>
      <p className="able-Contents-title" aria-hidden="true">{label}</p>
      <Button aria-expanded={open} aria-controls={listId} onPress={() => setOpen(!open)} className="able-Contents-toggle">
        {label}
        <Icon name="chevron-down" className="able-Contents-chevron" />
      </Button>
      <ol id={listId} className="able-Contents-list">
        {items.map((item) => (
          <li key={item.id} data-level={item.level ?? 2}
            onClickCapture={(event) => {
              // Native fragment navigation can move focus before Enter's keyup.
              if (event.target instanceof Element && event.target.closest('a')) {
                choose(item.id);
                setOpen(false);
              }
            }}>
            <Link
              href={`#${item.id}`}
              aria-current={item.id === current ? 'location' : undefined}
              className="able-Contents-link"
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}
