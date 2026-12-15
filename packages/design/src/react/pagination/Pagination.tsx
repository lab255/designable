'use client';
import { useMessages } from '../messages/Messages';
import type { Strings } from '../messages/catalogue';
import { useLocale } from 'react-aria-components';

import { useLayoutEffect, useRef, useState, type ComponentPropsWithRef } from 'react';
import { Button } from '../button/Button';
import { Icon } from '../icon/Icon';
import { cx } from '../shared';

export interface PaginationProps extends ComponentPropsWithRef<'nav'> {
  strings?: Strings<'pagination'>;
  pageCount: number;
  page?: number;
  defaultPage?: number;
  onPageChange?: (page: number) => void;
  isDisabled?: boolean;
}

/** One-based page navigation. The current page is announced and first and last pages stay reachable. */
export function Pagination({
  pageCount, page, defaultPage = 1, onPageChange, isDisabled, className, strings, ...rest
}: PaginationProps) {
  const m = useMessages('pagination', strings);
  const { locale } = useLocale();
  const [local, setLocal] = useState(defaultPage);
  const last = Math.max(1, Math.floor(pageCount));
  const current = Math.max(1, Math.min(last, page ?? local));
  const previous = useRef<HTMLButtonElement>(null);
  const nextPage = useRef<HTMLButtonElement>(null);
  const active = useRef<HTMLButtonElement>(null);
  const boundary = useRef<number | null>(null);

  // A native button loses focus when it becomes disabled. Follow the user's
  // navigation to the current page, or the remaining arrow in compact mode.
  useLayoutEffect(() => {
    if (boundary.current !== current) return;
    boundary.current = null;
    const source = current === 1 ? previous.current : nextPage.current;
    const focused = source?.ownerDocument.activeElement;
    if (focused !== source && focused !== source?.ownerDocument.body) return;
    const opposite = current === 1 ? nextPage.current : previous.current;
    const target = active.current?.getClientRects().length ? active.current : opposite;
    target?.focus();
  }, [current]);

  const select = (next: number, fromArrow = false) => {
    if (next === current) return;
    boundary.current = fromArrow && (next === 1 || next === last) ? next : null;
    if (page == null) setLocal(next);
    onPageChange?.(next);
  };
  const pages = last <= 7
    ? Array.from({ length: last }, (_, i) => i + 1)
    : current <= 4 ? [1, 2, 3, 4, 5, null, last]
    : current >= last - 3 ? [1, null, last - 4, last - 3, last - 2, last - 1, last]
    : [1, null, current - 1, current, current + 1, null, last];
  return (
    <nav aria-label={m.label} data-disabled={isDisabled || undefined} {...rest} className={cx('able-Pagination', className)}>
      <Button ref={previous} variant="outline" iconOnly aria-label={m.previous} isDisabled={isDisabled || current === 1}
        onPress={() => select(current - 1, true)}><Icon name="chevron-left" data-flip="" /></Button>
      <div className="able-Pagination-pages">
        {pages.map((n, index) => n == null
          ? <span key={'gap' + index} aria-hidden="true">…</span>
          : <Button key={index} ref={n === current ? active : undefined} variant="ghost" isDisabled={isDisabled}
              aria-label={m.page(n, locale)} aria-current={n === current ? 'page' : undefined}
              onPress={() => select(n)}>{n.toLocaleString(locale)}</Button>)}
      </div>
      <span className="able-Pagination-summary" aria-live="polite">{m.summary(current, last, locale)}</span>
      <Button ref={nextPage} variant="outline" iconOnly aria-label={m.next} isDisabled={isDisabled || current === last}
        onPress={() => select(current + 1, true)}><Icon name="chevron-right" data-flip="" /></Button>
    </nav>
  );
}
