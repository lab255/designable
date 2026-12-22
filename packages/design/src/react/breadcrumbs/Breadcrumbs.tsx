'use client';

import {
  Children, createContext, isValidElement, useCallback, useContext, useLayoutEffect, useRef, useState,
  type ComponentPropsWithRef, type CSSProperties, type ReactElement, type ReactNode,
} from 'react';
import { flushSync } from 'react-dom';
import { Button as AriaButton, LinkContext, MenuTrigger, useLocale, type Key } from 'react-aria-components';
import { Icon } from '../icon/Icon';
import { Menu, MenuItem } from '../menu/Menu';
import type { Strings } from '../messages/catalogue';
import { useMessages } from '../messages/Messages';
import { Popover } from '../popover/Popover';
import { useKit } from '../provider/DesignProvider';
import { cx } from '../shared';

export interface BreadcrumbsProps extends Omit<ComponentPropsWithRef<'nav'>, 'children' | 'onChange'> {
  /** One `Breadcrumb` per level, root first. The last is the current page. */
  children?: ReactNode;
  /**
   * How each level is drawn. `chevron` is a row of text links with chevrons
   * between them; `button` makes each level a quiet button with a quieter
   * chevron between. `pill` gives each button a fully rounded outline.
   * Friendly kits default to `pill` and technical kits to `chevron`.
   */
  variant?: 'chevron' | 'button' | 'pill';
  /**
   * The most levels to show, counting the current page. Levels between the
   * root and the nearest ancestors fold into a "more" menu. The trail also
   * folds by itself whenever it does not fit on one line.
   */
  maxVisible?: number;
  /** Disables every level, including the "more" menu. */
  isDisabled?: boolean;
  /** Called with a level's `id` (or its index when it has none) when that level is followed. */
  onAction?: (key: Key) => void;
  /** Names the landmark. Defaults to "Breadcrumbs". */
  'aria-label'?: string;
  /** The accessible name of the "more" button, given the number of folded levels. */
  moreLabel?: (count: number) => string;
  /** Replaces the trail's built-in words. */
  strings?: Strings<'breadcrumbs'>;
}

export interface BreadcrumbProps extends Omit<ComponentPropsWithRef<'li'>, 'children' | 'id'> {
  /** A `Link` to this level. In the last crumb it becomes plain text marked as the current page. */
  children?: ReactNode | ((state: { isCurrent: boolean; isDisabled: boolean }) => ReactNode);
  /** The key passed to the trail's `onAction`. */
  id?: Key;
}

interface Crumb {
  index: number;
  isCurrent: boolean;
  isDisabled: boolean;
  onAction?: (key: Key) => void;
}

const CrumbContext = /* @__PURE__ */ createContext<Crumb | null>(null);

/** What the menu and the measuring copy need from a crumb: its words and where it goes. */
interface CrumbInfo {
  key: Key;
  label: ReactNode;
  text: string;
  href?: string;
  onPress?: (e: never) => void;
}

function textOf(node: ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return '';
}

/** The first element in a crumb that looks like a link: the thing that carries `href` or `onPress`. */
function findLink(node: ReactNode): ReactElement<{ href?: string; onPress?: (e: never) => void; children?: ReactNode }> | null {
  let found: ReturnType<typeof findLink> = null;
  Children.forEach(node, (child) => {
    if (found || !isValidElement<{ href?: string; onPress?: () => void; children?: ReactNode }>(child)) return;
    const { props } = child;
    if ('href' in props || 'onPress' in props || typeof child.type !== 'string') found = child;
    else found = findLink(props.children);
  });
  return found;
}

function describe(child: ReactElement<BreadcrumbProps>, index: number, isDisabled: boolean): CrumbInfo {
  const { children, id } = child.props;
  const content = typeof children === 'function' ? children({ isCurrent: false, isDisabled }) : children;
  const link = findLink(content);
  const label = link ? link.props.children : content;
  return { key: id ?? index, label, text: textOf(label), href: link?.props.href, onPress: link?.props.onPress };
}

/**
 * Decides which levels to show. Always the current page; then the root; then
 * as many of the nearest ancestors as fit. Returns the indices of the levels
 * that fold into the menu (empty when the whole trail fits).
 */
function fold(widths: number[], more: number, gap: number, room: number, cap: number): number[] {
  const n = widths.length;
  const width = (shown: number[], folded: boolean) =>
    shown.reduce((sum, i) => sum + (widths[i] ?? 0), 0) + (folded ? more : 0) + gap * (shown.length - (folded ? 0 : 1));
  const all = widths.map((_, i) => i);
  if (n <= cap && width(all, false) <= room + 0.5) return [];
  if (n < 2) return [];
  // Root, the menu, then the nearest ancestors: try keeping as many as possible.
  for (let first = 2; first < n; first++) {
    const shown = [0, ...all.slice(first)];
    if (shown.length <= cap && width(shown, true) <= room + 0.5) return all.slice(1, first);
  }
  // Root and the current page alone do not fit: the menu and the current page.
  return all.slice(0, n - 1);
}

/**
 * A path back through parent pages, as a `nav` landmark around an ordered
 * list. The last level is the current page: plain text with
 * `aria-current="page"`, not a link, and not a Tab stop. When the trail is
 * longer than its container, the levels between the root and the nearest
 * ancestors fold into a "more" menu, decided before paint so nothing jumps.
 */
export function Breadcrumbs({
  children, variant, maxVisible, isDisabled = false, onAction, className, style,
  'aria-label': ariaLabelProp, moreLabel: moreLabelProp, strings, ...rest
}: BreadcrumbsProps) {
  const m = useMessages('breadcrumbs', strings);
  const { locale } = useLocale();
  const ariaLabel = ariaLabelProp ?? m.label;
  const moreLabel = moreLabelProp ?? ((count: number) => m.more(count, locale));
  const kit = useKit();
  const look = variant ?? (kit.language === 'friendly' ? 'pill' : 'chevron');
  const items = Children.toArray(children).filter(isValidElement) as ReactElement<BreadcrumbProps>[];
  const infos = items.map((item, i) => describe(item, i, isDisabled));
  const cap = Math.max(1, maxVisible ?? Infinity);

  const list = useRef<HTMLOListElement>(null);
  const ruler = useRef<HTMLOListElement>(null);
  const [folded, setFolded] = useState<number[] | null>(null);

  // The measuring copy holds every level at its natural width; the visible list's
  // own width is the room available. Neither depends on what is folded, so the
  // decision cannot oscillate.
  const decide = useCallback((sync: boolean) => {
    const ol = list.current;
    const measure = ruler.current;
    if (!ol || !measure) return;
    const cells = Array.from(measure.children) as HTMLElement[];
    const more = cells.pop()!;
    const widths = cells.map((cell) => cell.getBoundingClientRect().width);
    const gap = parseFloat(getComputedStyle(measure).columnGap) || 0;
    const next = fold(widths, more.getBoundingClientRect().width, gap, ol.clientWidth, cap);
    const apply = () => setFolded((prev) => (prev && prev.join() === next.join() ? prev : next));
    if (sync) flushSync(apply);
    else apply();
  }, [cap]);

  useLayoutEffect(() => decide(false));
  useLayoutEffect(() => {
    if (typeof ResizeObserver === 'undefined') return;
    // Runs after layout and before paint; flushSync keeps the new arrangement in the same frame.
    const observer = new ResizeObserver(() => decide(true));
    if (list.current) observer.observe(list.current);
    if (ruler.current) observer.observe(ruler.current);
    return () => observer.disconnect();
  }, [decide]);

  const hidden = new Set(folded ?? []);
  const menuAt = folded && folded.length ? folded[0] : -1;
  const last = items.length - 1;

  const moreMenu = (
    <li className="able-Breadcrumb" data-more="" key="more">
      <MenuTrigger>
        <AriaButton className="able-Breadcrumb-target able-Breadcrumbs-more" aria-label={moreLabel(hidden.size)} isDisabled={isDisabled}>
          <Icon name="more" />
        </AriaButton>
        <Popover placement="bottom start">
          <Menu aria-label={moreLabel(hidden.size)} onAction={(key) => {
            const info = infos.find((item) => item.key === key);
            info?.onPress?.(undefined as never);
            onAction?.(key);
          }}>
            {infos.filter((_, i) => hidden.has(i)).map((info) => (
              <MenuItem key={String(info.key)} id={info.key} href={info.href} textValue={info.text}>
                {info.label}
              </MenuItem>
            ))}
          </Menu>
        </Popover>
      </MenuTrigger>
      <Separator />
    </li>
  );

  return (
    <nav {...rest} aria-label={ariaLabel} className={cx('able-Breadcrumbs', className)} style={style}
      data-variant={look} data-folded={folded ? String(folded.length > 0) : undefined}>
      <ol ref={list} className="able-Breadcrumbs-list">
        {items.map((item, i) => {
          if (i === menuAt) return moreMenu;
          if (hidden.has(i)) return null;
          return (
            <CrumbContext.Provider key={item.key ?? i} value={{ index: i, isCurrent: i === last, isDisabled, onAction }}>
              {item}
            </CrumbContext.Provider>
          );
        })}
      </ol>
      {/* An inert copy at natural width, for measuring. Its words come from CSS so they are neither read nor found twice. */}
      <ol ref={ruler} className="able-Breadcrumbs-list able-Breadcrumbs-ruler" aria-hidden="true" inert>
        {infos.map((info, i) => (
          <li key={i} className="able-Breadcrumb">
            <span className="able-Breadcrumb-target" data-label={info.text} data-current={i === last ? '' : undefined} />
            {i !== last && <Separator />}
          </li>
        ))}
        <li className="able-Breadcrumb">
          <span className="able-Breadcrumb-target able-Breadcrumbs-more"><Icon name="more" /></span>
          <Separator />
        </li>
      </ol>
    </nav>
  );
}

function Separator() {
  return <Icon name="chevron-right" size="small" className="able-Breadcrumb-separator" data-flip="" />;
}

/** One level of the trail. Wrap one `Link` per level; the separator follows reading direction. */
export function Breadcrumb({ children, className, id, style, ...rest }: BreadcrumbProps) {
  const crumb = useContext(CrumbContext);
  const isCurrent = crumb?.isCurrent ?? false;
  const isDisabled = crumb?.isDisabled ?? false;
  const content = typeof children === 'function' ? children({ isCurrent, isDisabled }) : children;
  const key = id ?? crumb?.index ?? 0;
  let body: ReactNode;
  if (isCurrent) {
    // The page you are on is not somewhere to go: text, not a link.
    const link = findLink(content);
    body = (
      <span className="able-Breadcrumb-target" aria-current="page" data-current="">
        {link ? link.props.children : content}
      </span>
    );
  } else {
    body = (
      <LinkContext.Provider value={{ isDisabled, className: 'able-Breadcrumb-target', onPress: () => crumb?.onAction?.(key) }}>
        {content}
      </LinkContext.Provider>
    );
  }
  return (
    <li {...rest} className={cx('able-Breadcrumb', className)} style={style as CSSProperties}
      data-current={isCurrent || undefined} data-disabled={isDisabled || undefined}>
      {body}
      {!isCurrent && <Separator />}
    </li>
  );
}
