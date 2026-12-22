'use client';

import { useLayoutEffect, useRef, useState, type ComponentPropsWithRef } from 'react';
import { Button, Tabs as Root, TabList as List, Tab as Item, TabPanel as Panel } from 'react-aria-components';
import { useMessages } from '../messages/Messages';
import { Icon } from '../icon/Icon';
import { useMergedRef } from '../useMergedRef';
import { rx } from '../shared';

export interface TabsProps extends ComponentPropsWithRef<typeof Root> {
  /**
   * How the tabs are drawn.
   * - `underline` (default): text tabs over a rule; the selected one is underlined.
   * - `pill`: button tabs at the kit's control radius; the selected one is filled.
   *   Use above content that has no frame of its own, such as a list or a chart.
   * - `attached`: folder tabs. Each is rounded on its outer edge, and the selected
   *   one joins the framed panel below it (or beside it, when vertical). Use when
   *   the panel is a distinct surface, such as settings or a code sample.
   *
   * Every variant works in both orientations and scrolls when the tabs overflow.
   * Corners follow the kit, so technical kits stay square.
   */
  variant?: 'underline' | 'pill' | 'attached';
}
export type TabListProps<T extends object = object> = ComponentPropsWithRef<typeof List<T>>;
export type TabProps = ComponentPropsWithRef<typeof Item>;
export type TabPanelProps = ComponentPropsWithRef<typeof Panel>;

/** Switch between related views. Arrow keys activate tabs unless keyboardActivation is manual. */
export function Tabs({ variant = 'underline', className, ...rest }: TabsProps) {
  return <Root {...rest} data-variant={variant} className={rx('able-Tabs', className)} />;
}

/**
 * Name the group here with aria-label or aria-labelledby.
 *
 * When the tabs do not fit, the list scrolls without a scrollbar. The side
 * that hides tabs fades out. Tab reaches the visible paging buttons after
 * the list. Arrows within the list bring the focused tab into view.
 */
export function TabList<T extends object>({ className, ref, ...rest }: TabListProps<T>) {
  const m = useMessages('tabs');
  const earlier = useRef<HTMLButtonElement>(null);
  const later = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const merged = useMergedRef<HTMLDivElement>(list, ref);
  const [edges, setEdges] = useState({ start: false, end: false });

  // A button disappears at its edge. Keep focus on the other direction
  // (or back on the tab if resizing removed overflow altogether).
  useLayoutEffect(() => {
    const node = list.current;
    if (!node) return;
    const active = node.ownerDocument.activeElement;
    if ((!edges.start && earlier.current === active) || (!edges.end && later.current === active)) {
      const target = edges.start ? earlier.current : edges.end ? later.current : node.querySelector<HTMLElement>('[role="tab"][tabindex="0"]');
      target?.focus({ preventScroll: true });
    }
  }, [edges]);

  useLayoutEffect(() => {
    const node = list.current;
    if (!node) return;
    // Firefox puts scroll containers in the tab order. Only the roving tab
    // should be a stop, including when moving backwards with Shift+Tab.
    node.tabIndex = -1;
    const update = () => {
      const vertical = node.getAttribute('aria-orientation') === 'vertical';
      const room = vertical ? node.scrollHeight - node.clientHeight : node.scrollWidth - node.clientWidth;
      // scrollLeft runs negative in right-to-left text; the distance from the start is what counts.
      const at = Math.abs(vertical ? node.scrollTop : node.scrollLeft);
      const start = room > 1 && at > 1;
      const end = room > 1 && at < room - 1;
      setEdges((was) => (was.start === start && was.end === end ? was : { start, end }));
    };
    update();
    const sizes = new ResizeObserver(update);
    const watch = () => {
      sizes.disconnect();
      sizes.observe(node);
      for (const child of node.children) sizes.observe(child);
      update();
    };
    watch();
    const rows = new MutationObserver(watch);
    rows.observe(node, { childList: true });
    node.addEventListener('scroll', update, { passive: true });
    return () => {
      sizes.disconnect();
      rows.disconnect();
      node.removeEventListener('scroll', update);
    };
  }, []);

  const page = (toward: 1 | -1) => {
    const node = list.current;
    if (!node) return;
    const vertical = node.getAttribute('aria-orientation') === 'vertical';
    const rtl = getComputedStyle(node).direction === 'rtl';
    const distance = (vertical ? node.clientHeight : node.clientWidth) * 0.8 * toward;
    const still = getComputedStyle(node).getPropertyValue('--able-expression').trim() === '0' ||
      matchMedia('(prefers-reduced-motion: reduce)').matches;
    node.scrollBy({
      left: vertical ? 0 : rtl ? -distance : distance,
      top: vertical ? distance : 0,
      behavior: still ? 'auto' : 'smooth',
    });
  };

  return (
    <div
      className="able-TabList-frame"
      data-overflow-start={edges.start || undefined}
      data-overflow-end={edges.end || undefined}
      onFocusCapture={(event) => {
        // Browsers can focus a scroll container itself. React Aria handles
        // Enter and Space on the roving tab, so pass bare list focus to it.
        if (event.target === list.current && !list.current.contains(event.relatedTarget)) {
          list.current.querySelector<HTMLElement>('[role="tab"][tabindex="0"]')?.focus();
        }
      }}
    >
      <List {...rest} ref={merged} className={rx('able-TabList', className)} />
      <span className="able-TabList-scrollers">
        <Button className="able-TabList-scroll" data-side="start" ref={earlier} aria-label={m.earlier} preventFocusOnPress onPress={() => page(-1)}>
          <Icon name="chevron-left" data-flip="" />
        </Button>
        <Button className="able-TabList-scroll" data-side="end" ref={later} aria-label={m.later} preventFocusOnPress onPress={() => page(1)}>
          <Icon name="chevron-right" data-flip="" />
        </Button>
      </span>
    </div>
  );
}

/** Match its id to the corresponding TabPanel. */
export function Tab({ className, ...rest }: TabProps) {
  return <Item {...rest} className={rx('able-Tab', className)} />;
}

/** Text panels share their intrinsic width. Set shouldForceMount on richer
 * panels to measure them together when keeping inactive children mounted is safe. */
export function TabPanel({ className, ...rest }: TabPanelProps) {
  return <Panel shouldForceMount={typeof rest.children === 'string'} {...rest} className={rx('able-TabPanel', className)} />;
}
