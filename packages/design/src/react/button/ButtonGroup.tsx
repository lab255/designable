'use client';

import {
  Children,
  isValidElement,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { flushSync } from 'react-dom';
import { MenuTrigger, SubmenuTrigger, type PressEvent } from 'react-aria-components';
import { Icon } from '../icon/Icon';
import { Menu, MenuItem } from '../menu/Menu';
import type { Strings } from '../messages/catalogue';
import { useMessages } from '../messages/Messages';
import { Popover } from '../popover/Popover';
import { cx, type Size, type Variant } from '../shared';
import { useMergedRef } from '../useMergedRef';
import { Button, ButtonLink, type ButtonProps } from './Button';
import { MenuButton, type MenuButtonProps } from './MenuButton';

export interface ButtonGroupProps extends ComponentPropsWithRef<'div'> {
  /**
   * The buttons: `Button`, `ButtonLink`, `MenuButton` or `SplitButton`.
   * Each takes `priority` and `collapseBelow` to say how it behaves when
   * the group overflows into a menu.
   */
  children: ReactNode;
  /**
   * Join the buttons into one piece with shared edges: for a tight set of
   * commands on one thing, such as Undo and Redo. Apart, with the kit's
   * button gap, is the default and suits a row of unrelated actions.
   */
  joined?: boolean;
  /**
   * What happens when the buttons do not fit.
   * - `wrap`: they wrap onto another line. The default.
   * - `menu`: those that do not fit move into a "More" menu at the end,
   *   lowest `priority` first. The group measures its own width, so it
   *   answers to the space it is given, not to the size of the screen. It
   *   needs a container that gives it a width: a block, or a flex row,
   *   where it takes what the other items leave.
   */
  overflow?: 'wrap' | 'menu';
  /** Which end the buttons gather at when `overflow="menu"` leaves room to spare. */
  align?: 'start' | 'end';
  /** Names the More button. Say what the hidden buttons have in common: "More document actions". */
  moreLabel?: string;
  /** The More button's look. Defaults to the look of the group's last button. */
  moreVariant?: Variant;
  moreSize?: Size;
  /** Replaces the group's built-in words. */
  strings?: Strings<'buttonGroup'>;
}

type Child = ReactElement<ButtonProps & Partial<Pick<MenuButtonProps, 'label' | 'onAction' | 'menuProps'>> & { href?: string }>;

/** Only the system's own buttons can be redrawn as menu items; anything else keeps its place in the row. */
const canCollapse = (child: Child) => child.type === Button || child.type === ButtonLink || child.type === MenuButton;

/** A button's `onPress` and `action` expect a press; a menu item reports a click. */
function pressFrom(click: MouseEvent<Element>): PressEvent {
  const box = click.currentTarget.getBoundingClientRect();
  const { shiftKey, ctrlKey, metaKey, altKey } = click;
  // A click made by a key has no detail and no position.
  const fromKeys = click.detail === 0;
  return {
    type: 'press',
    pointerType: fromKeys ? 'keyboard' : 'mouse',
    target: click.currentTarget,
    shiftKey, ctrlKey, metaKey, altKey,
    x: fromKeys ? box.width / 2 : click.clientX - box.x,
    y: fromKeys ? box.height / 2 : click.clientY - box.y,
    continuePropagation: () => {},
  } as PressEvent;
}

/** The same command, as a row in the More menu. */
function asMenuItem(child: Child, index: number) {
  const { props } = child;
  const text = child.type === MenuButton ? (props.iconOnly ? props['aria-label'] : props.label) : props.iconOnly ? props['aria-label'] : props.children;
  const icon = child.type === MenuButton ? (props.iconOnly ? props.label : props.iconStart) : props.iconOnly ? props.children : props.iconStart;
  const shared = {
    id: `able-overflow-${index}`,
    iconStart: icon,
    tone: props.tone === 'danger' ? ('danger' as const) : ('neutral' as const),
    isDisabled: props.isDisabled || props.isPending || props.state === 'pending',
    textValue: typeof text === 'string' ? text : props['aria-label'],
  };
  if (child.type === MenuButton) {
    return (
      <SubmenuTrigger key={index}>
        <MenuItem {...shared}>{text}</MenuItem>
        <Popover>
          <Menu {...props.menuProps} onAction={(key) => props.onAction?.(key)}>{props.children}</Menu>
        </Popover>
      </SubmenuTrigger>
    );
  }
  return (
    <MenuItem
      key={index}
      {...shared}
      href={props.href}
      onClick={(click) => {
        // Not `onPress`: a key press is reported on key up, and with reduced
        // motion the menu has closed and taken the item with it by then.
        const event = pressFrom(click);
        props.onPress?.(event);
        void props.action?.(event);
      }}
    >
      {text}
    </MenuItem>
  );
}

const same = (a: ReadonlySet<number>, b: ReadonlySet<number>) => a.size === b.size && [...a].every((value) => b.has(value));

/**
 * A row of buttons that belong together, with the kit's gap between them or
 * `joined` into one piece.
 *
 * With `overflow="menu"` it keeps to one line: when the container is too
 * narrow, the buttons that matter least move into a More menu, and come
 * back when there is room. Nothing is lost, only moved, and every button
 * keeps its name, icon and action there. Give the group an `aria-label`
 * when its purpose is not obvious from the buttons alone.
 */
export function ButtonGroup({
  children,
  joined,
  overflow = 'wrap',
  align = 'start',
  moreLabel,
  strings,
  moreVariant,
  moreSize,
  className,
  ref,
  ...rest
}: ButtonGroupProps) {
  const m = useMessages('buttonGroup', strings);
  const items = Children.toArray(children).filter(isValidElement) as Child[];
  const root = useRef<HTMLDivElement>(null);
  const mergedRef = useMergedRef(root, ref);
  const [hidden, setHidden] = useState<ReadonlySet<number>>(() => new Set());
  const collapsing = overflow === 'menu';
  // What decides the fit, so a change of buttons or their settings measures again.
  const signature = items.map((child) => `${child.key}:${child.props.priority ?? 0}:${child.props.collapseBelow ?? ''}:${canCollapse(child) ? 1 : 0}`).join('|');
  const latest = useRef(items);
  latest.current = items;

  const measure = useCallback(() => {
    const element = root.current;
    if (!element) return;
    const slots = Array.from(element.querySelectorAll<HTMLElement>(':scope > .able-ButtonGroup-item'));
    const more = slots.find((slot) => slot.dataset.more !== undefined);
    const widths = new Map<number, number>();
    for (const slot of slots) if (slot.dataset.index) widths.set(Number(slot.dataset.index), slot.getBoundingClientRect().width);
    const style = getComputedStyle(element);
    const gap = parseFloat(style.columnGap) || 0;
    const available = element.clientWidth - parseFloat(style.paddingInlineStart) - parseFloat(style.paddingInlineEnd);
    const moreWidth = more?.getBoundingClientRect().width ?? 0;
    const all = latest.current;

    const next = new Set<number>();
    all.forEach((child, index) => {
      const below = child.props.collapseBelow;
      if (below != null && canCollapse(child) && available < below) next.add(index);
    });
    const needed = () => {
      let total = 0;
      let count = 0;
      all.forEach((_, index) => {
        if (next.has(index)) return;
        total += widths.get(index) ?? 0;
        count += 1;
      });
      // The More button's place is counted before it is needed, so showing it never pushes another button out.
      if (next.size > 0) {
        total += moreWidth;
        count += 1;
      }
      return total + gap * Math.max(0, count - 1);
    };
    // Least important first; among equals, the last in the row.
    const leaving = all
      .map((child, index) => ({ index, priority: child.props.priority ?? 0, able: canCollapse(child) }))
      .filter((entry) => entry.able && !next.has(entry.index))
      .sort((a, b) => a.priority - b.priority || b.index - a.index);
    while (needed() > available + 0.5 && leaving.length > 0) next.add(leaving.shift()!.index);
    setHidden((last) => (same(last, next) ? last : next));
  }, []);

  // Before the first paint and after every change of content: the row is never seen overflowing.
  useLayoutEffect(() => {
    if (!collapsing) return;
    measure();
  }, [collapsing, measure, signature]);

  useLayoutEffect(() => {
    const element = root.current;
    if (!collapsing || !element || typeof ResizeObserver === 'undefined') return;
    // Observers report before the frame is painted; committing here keeps the change in that same frame.
    const observer = new ResizeObserver(() => flushSync(measure));
    observer.observe(element);
    for (const slot of element.querySelectorAll(':scope > .able-ButtonGroup-item')) observer.observe(slot);
    return () => observer.disconnect();
  }, [collapsing, measure, signature]);

  const overflowed = collapsing ? items.map((_, index) => index).filter((index) => hidden.has(index)) : [];
  const visible = items.map((_, index) => index).filter((index) => !overflowed.includes(index));
  const hasMore = overflowed.length > 0;
  const last = items.at(-1)?.props;
  const position = (place: number, count: number) => (count === 1 ? 'only' : place === 0 ? 'first' : place === count - 1 ? 'last' : 'middle');
  const count = visible.length + (hasMore ? 1 : 0);

  return (
    <div
      role="group"
      {...rest}
      ref={mergedRef}
      className={cx('able-ButtonGroup', className)}
      data-joined={joined ? '' : undefined}
      data-overflow={overflow}
      data-align={align}
    >
      {visible.map((index, place) => (
        <div key={items[index]!.key ?? index} className="able-ButtonGroup-item" data-index={index} data-position={position(place, count)}>
          {items[index]}
        </div>
      ))}
      {collapsing && (
        <div
          key="able-more"
          className="able-ButtonGroup-item"
          data-more=""
          data-position={position(count - 1, count)}
          data-parked={hasMore ? undefined : ''}
          inert={!hasMore}
        >
          <MenuTrigger>
            <Button variant={moreVariant ?? last?.variant} size={moreSize ?? last?.size} iconOnly aria-label={moreLabel ?? m.more}>
              <Icon name="more" />
            </Button>
            <Popover placement="bottom end">
              <Menu>{overflowed.map((index) => asMenuItem(items[index]!, index))}</Menu>
            </Popover>
          </MenuTrigger>
        </div>
      )}
      {/* Kept out of sight, not out of the document: their widths say when there is room for them again. */}
      {overflowed.map((index) => (
        <div key={items[index]!.key ?? index} className="able-ButtonGroup-item" data-index={index} data-parked="" inert aria-hidden="true">
          {items[index]}
        </div>
      ))}
    </div>
  );
}
