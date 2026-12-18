'use client';
import { useMessages } from '../messages/Messages';
import type { Strings } from '../messages/catalogue';
import { useLocale } from 'react-aria-components';

import { useId, useLayoutEffect, useRef, useState, type ComponentPropsWithRef, type CSSProperties } from 'react';
import { useLiveRegion } from '../live-region/useLiveRegion';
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
  /**
   * Show "Page [ 3 ] of 42" with a typeable page number in place of the page
   * buttons. The field is as wide as the largest page number. It commits on
   * Enter or when focus leaves, keeps the number within range, and announces
   * the page it went to. Escape puts back the current page.
   *
   * Left out, the field appears when there are more pages than fit as
   * buttons (more than seven), and the buttons otherwise. `true` or `false`
   * chooses one whatever the count.
   */
  pageInput?: boolean;
}

/** The most pages shown as one button each. */
const MAX_BUTTONS = 7;

/** One-based page navigation. The current page is announced and first and last pages stay reachable.
 * Past seven pages people type the page they want, "Page [ 3 ] of 42"; up to seven, each page is a button. */
export function Pagination({
  pageCount, page, defaultPage = 1, onPageChange, isDisabled, pageInput, className, strings, ...rest
}: PaginationProps) {
  const m = useMessages('pagination', strings);
  const { locale } = useLocale();
  const [local, setLocal] = useState(defaultPage);
  const last = Math.max(1, Math.floor(pageCount));
  // More pages than fit as buttons: type the one you want.
  const typed = pageInput ?? last > MAX_BUTTONS;
  // Beside a page field the arrows drop their frame, so the field is the one box: the place to type.
  const arrows = typed ? 'ghost' : 'outline';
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
  const id = useId();
  const [live, say] = useLiveRegion();
  const [draft, setDraft] = useState<string>();
  function commit() {
    if (draft == null) return;
    setDraft(undefined);
    const typed = Number.parseInt(draft.replace(/[^0-9]/g, ''), 10);
    if (!Number.isFinite(typed)) return;
    const next = Math.max(1, Math.min(last, typed));
    select(next);
    say(next === typed ? m.summary(next, last, locale) : m.clamped(next, last, locale));
  }
  const digits = String(last).length;
  const field = typed && (
    <span className="able-Pagination-jump">
      <label htmlFor={id + 'page'}>{m.pageField}</label>
      <input
        id={id + 'page'}
        className="able-Pagination-input"
        type="text"
        inputMode="numeric"
        autoComplete="off"
        enterKeyHint="go"
        aria-label={m.pageNumber}
        aria-describedby={id + 'of'}
        disabled={isDisabled}
        style={{ '--able-_digits': digits } as CSSProperties}
        value={draft ?? String(current)}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setDraft(e.currentTarget.value.replace(/[^0-9]/g, '').slice(0, digits + 1))}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); commit(); }
          else if (e.key === 'Escape' && draft != null) { e.preventDefault(); e.stopPropagation(); setDraft(undefined); }
          else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            const next = Math.max(1, Math.min(last, current + (e.key === 'ArrowUp' ? 1 : -1)));
            setDraft(undefined);
            select(next);
            say(m.summary(next, last, locale));
          }
        }}
      />
      <span id={id + 'of'}>{m.ofTotal(last, locale)}</span>
      {live}
    </span>
  );
  const pages = last <= MAX_BUTTONS
    ? Array.from({ length: last }, (_, i) => i + 1)
    : current <= 4 ? [1, 2, 3, 4, 5, null, last]
    : current >= last - 3 ? [1, null, last - 4, last - 3, last - 2, last - 1, last]
    : [1, null, current - 1, current, current + 1, null, last];
  return (
    <nav aria-label={m.label} data-disabled={isDisabled || undefined} data-page-input={typed || undefined} {...rest} className={cx('able-Pagination', className)}>
      <Button ref={previous} variant={arrows} iconOnly aria-label={m.previous} isDisabled={isDisabled || current === 1}
        onPress={() => select(current - 1, true)}><Icon name="chevron-left" data-flip="" /></Button>
      {field || <div className="able-Pagination-pages">
        {pages.map((n, index) => n == null
          ? <span key={'gap' + index} aria-hidden="true">…</span>
          : <Button key={index} ref={n === current ? active : undefined} variant="ghost" isDisabled={isDisabled}
              aria-label={m.page(n, locale)} aria-current={n === current ? 'page' : undefined}
              onPress={() => select(n)}>{n.toLocaleString(locale)}</Button>)}
      </div>}
      {!typed && <span className="able-Pagination-summary" aria-live="polite">{m.summary(current, last, locale)}</span>}
      <Button ref={nextPage} variant={arrows} iconOnly aria-label={m.next} isDisabled={isDisabled || current === last}
        onPress={() => select(current + 1, true)}><Icon name="chevron-right" data-flip="" /></Button>
    </nav>
  );
}
