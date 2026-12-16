'use client';
import { useMessages } from '../messages/Messages';
import type { Strings } from '../messages/catalogue';
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { Button as AriaButton } from 'react-aria-components';
import { Menu, MenuItem } from '../menu/Menu';
import { Popover } from '../popover/Popover';
import { Icon } from '../icon/Icon';
import { cx } from '../shared';

export interface SplitPaneProps extends Omit<ComponentPropsWithRef<'div'>, 'children'> {
  strings?: Strings<'splitPane'>;
  /** Names the leading pane. The separator, its menu and the collapse commands use it. */
  label: string;
  /** The leading pane: the list, the source, the map. */
  primary: ReactNode;
  /** The trailing pane: the detail, the preview, the results. */
  children?: ReactNode;
  /** `horizontal` puts the panes side by side; `vertical` stacks them and needs a container with a height. */
  orientation?: 'horizontal' | 'vertical';
  /** Size of the leading pane, in percent of the space the two panes share. */
  size?: number;
  defaultSize?: number;
  onSizeChange?: (size: number) => void;
  /** Smallest and largest size of the leading pane, in percent. */
  minSize?: number;
  maxSize?: number;
  /** Whether people can hide the leading pane. On by default. */
  collapsible?: boolean;
  collapsed?: boolean;
  defaultCollapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  /** Fill the container's height and let each pane scroll on its own. Vertical splits always fill. */
  fill?: boolean;
  /** `stack` puts the panes one above the other when the split is narrower than 45rem. */
  reflow?: 'stack' | 'none';
  /** Remember size and collapsed state in localStorage under this key. */
  storageKey?: string;
}

const STEP = 2;
const BIG_STEP = 10;

/**
 * Two related views side by side, with a separator people can move. Use it
 * when someone needs both views at once and should decide how much room each
 * gets: a list beside the item it opens, a source beside its preview, a map
 * above its results. For a fixed arrangement use `Grid`; for views read one at
 * a time use `Tabs`.
 *
 * Drag the separator, or focus it and use the arrow keys (Shift for bigger
 * steps), Home and End. Enter hides and shows the leading pane. Pressing the
 * grip opens the same commands as a menu, so nothing needs a drag. Double-click
 * the separator to return to the starting size. Below 45rem a horizontal split
 * stacks its panes.
 */
export function SplitPane({
  label,
  primary,
  children,
  orientation = 'horizontal',
  size: sizeProp,
  defaultSize = 36,
  onSizeChange,
  minSize = 20,
  maxSize = 80,
  collapsible = true,
  collapsed: collapsedProp,
  defaultCollapsed = false,
  onCollapsedChange,
  fill,
  reflow = 'stack',
  storageKey,
  className,
  strings,
  ...rest
}: SplitPaneProps) {
  const m = useMessages('splitPane', strings);
  const clamp = useCallback((value: number) => Math.round(Math.max(minSize, Math.min(maxSize, value)) * 10) / 10, [minSize, maxSize]);
  const vertical = orientation === 'vertical';
  const [ownSize, setOwnSize] = useState(() => clamp(defaultSize));
  const [ownCollapsed, setOwnCollapsed] = useState(defaultCollapsed);
  const size = sizeProp === undefined ? ownSize : clamp(sizeProp);
  const collapsed = collapsible && (collapsedProp ?? ownCollapsed);
  const resize = (next: number) => {
    const value = clamp(next);
    if (sizeProp === undefined) setOwnSize(value);
    if (value !== size) onSizeChange?.(value);
  };
  const collapse = (next: boolean) => {
    if (!collapsible) return;
    if (collapsedProp === undefined) setOwnCollapsed(next);
    if (next !== collapsed) onCollapsedChange?.(next);
  };
  const [ready, setReady] = useState<string>();
  const [dragging, setDragging] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const dragged = useRef(false);
  const id = useId();
  const track = useRef<HTMLDivElement>(null);
  const tools = useRef<HTMLDivElement>(null);
  const grip = useRef<HTMLButtonElement>(null);
  const separator = useRef<HTMLDivElement>(null);
  // The menu has no trigger of its own in the tab order; keyboard focus lands on the separator.
  const closeMenu = () => {
    setMenuOpen(false);
    requestAnimationFrame(() => separator.current?.focus({ preventScroll: true }));
  };

  useEffect(() => {
    if (!storageKey) return;
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
      if (Number.isFinite(saved?.size)) {
        setOwnSize(clamp(saved.size));
        setOwnCollapsed(collapsible && saved.hidden === true);
      }
    } catch {}
    setReady(storageKey);
  }, [storageKey]);
  useEffect(() => {
    if (storageKey && ready === storageKey)
      try {
        localStorage.setItem(storageKey, JSON.stringify({ size, hidden: collapsed }));
      } catch {}
  }, [ready, storageKey, size, collapsed]);

  /** Size of the leading pane under a pointer position, or undefined past the collapse point. */
  function sizeAt(x: number, y: number) {
    const box = track.current!.getBoundingClientRect();
    const gutter = tools.current!.getBoundingClientRect();
    const rtl = getComputedStyle(track.current!).direction === 'rtl';
    const span = vertical ? box.height - gutter.height : box.width - gutter.width;
    const at = vertical ? y - box.top - gutter.height / 2 : (rtl ? box.right - x : x - box.left) - gutter.width / 2;
    return (at / Math.max(1, span)) * 100;
  }

  function startDrag(e: ReactPointerEvent) {
    if (e.button !== 0 || e.pointerType === 'touch' && e.currentTarget.classList.contains('able-SplitPane-handle')) return;
    const fromSeparator = e.currentTarget.getAttribute('role') === 'separator';
    if (fromSeparator) e.preventDefault();
    const x0 = e.clientX;
    const y0 = e.clientY;
    dragged.current = false;
    const moveTo = (ev: PointerEvent) => {
      if (!dragged.current) {
        if (!fromSeparator && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 4) return;
        dragged.current = true;
        setDragging(true);
      }
      const next = sizeAt(ev.clientX, ev.clientY);
      if (collapsible && next < minSize / 2) collapse(true);
      else {
        if (collapsed) collapse(false);
        resize(next);
      }
    };
    const end = () => {
      window.removeEventListener('pointermove', moveTo);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      setDragging(false);
      // Let the click that ends a drag from the grip pass without opening the menu.
      setTimeout(() => (dragged.current = false), 0);
    };
    window.addEventListener('pointermove', moveTo);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    if (fromSeparator) moveTo(e.nativeEvent);
  }

  function onKeyDown(e: ReactKeyboardEvent) {
    const rtl = getComputedStyle(track.current!).direction === 'rtl';
    const step = e.shiftKey ? BIG_STEP : STEP;
    const grow = vertical ? 'ArrowDown' : rtl ? 'ArrowLeft' : 'ArrowRight';
    const shrink = vertical ? 'ArrowUp' : rtl ? 'ArrowRight' : 'ArrowLeft';
    if (e.key === grow) {
      if (collapsed) collapse(false);
      else resize(size + step);
    } else if (e.key === shrink) {
      if (!collapsed) resize(size - step);
    } else if (e.key === 'Home') {
      if (!collapsed) resize(minSize);
    } else if (e.key === 'End') {
      if (collapsed) collapse(false);
      resize(maxSize);
    } else if (e.key === 'Enter' && collapsible) collapse(!collapsed);
    else return;
    e.preventDefault();
  }

  const columns = collapsed ? 'auto minmax(0,1fr)' : `minmax(0,${size}fr) auto minmax(0,${Math.round((100 - size) * 10) / 10}fr)`;
  const percent = (value: number) => Math.round(value) + '%';
  return (
    <div
      {...rest}
      className={cx('able-SplitPane', className)}
      data-orientation={orientation}
      data-fill={fill || vertical || undefined}
      data-reflow={reflow}
      data-dragging={dragging || undefined}
    >
      <div
        ref={track}
        className="able-SplitPane-track"
        data-collapsed={collapsed || undefined}
        style={vertical ? { gridTemplateRows: columns } : { gridTemplateColumns: columns }}
      >
        <div id={id} className="able-SplitPane-pane" data-pane="primary" data-collapsed={collapsed || undefined}>
          {primary}
        </div>
        <div
          ref={tools}
          className="able-SplitPane-tools"
          data-hovered={hovered || undefined}
          data-active={dragging || menuOpen || undefined}
          onPointerEnter={(e) => e.pointerType === 'mouse' && setHovered(true)}
          onPointerLeave={() => setHovered(false)}
        >
          <div
            ref={separator}
            role="separator"
            className="able-SplitPane-separator"
            tabIndex={0}
            aria-orientation={vertical ? 'horizontal' : 'vertical'}
            aria-label={label}
            aria-controls={id}
            aria-valuemin={collapsible ? 0 : minSize}
            aria-valuemax={maxSize}
            aria-valuenow={collapsed ? 0 : Math.round(size)}
            aria-valuetext={collapsed ? m.hidden : percent(size)}
            onKeyDown={onKeyDown}
            onPointerDown={startDrag}
            onDoubleClick={() => {
              collapse(false);
              resize(defaultSize);
            }}
          />
          <span className="able-SplitPane-handle" onPointerDownCapture={startDrag}>
            {collapsed ? (
              <AriaButton
                className="able-SplitPane-grip"
                excludeFromTabOrder
                aria-label={m.show(label)}
                aria-controls={id}
                aria-expanded={false}
                onPress={() => !dragged.current && collapse(false)}
              >
                <Icon name={vertical ? 'chevron-down' : 'chevron-right'} data-flip="" />
              </AriaButton>
            ) : (
              <>
                {/* Opens on release, not on press, so a drag that starts on the grip never opens it. */}
                <AriaButton
                  ref={grip}
                  className="able-SplitPane-grip"
                  excludeFromTabOrder
                  aria-label={m.resize(label)}
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  onPress={() => !dragged.current && setMenuOpen(true)}
                >
                  <span className="able-SplitPane-dots" aria-hidden="true" />
                </AriaButton>
                <Popover triggerRef={grip} isOpen={menuOpen} onOpenChange={(open) => !open && closeMenu()} placement={vertical ? 'bottom' : 'end'}>
                  <Menu
                    autoFocus="first"
                    aria-label={m.resize(label)}
                    disabledKeys={[size >= maxSize && 'grow', size <= minSize && 'shrink', size === clamp(50) && 'equal', size === clamp(defaultSize) && 'reset'].filter((k): k is string => !!k)}
                    onAction={(key) => {
                      if (key === 'grow') resize(size + BIG_STEP);
                      else if (key === 'shrink') resize(size - BIG_STEP);
                      else if (key === 'equal') resize(50);
                      else if (key === 'reset') resize(defaultSize);
                      else if (key === 'hide') collapse(true);
                      closeMenu();
                    }}
                  >
                    <MenuItem id="grow">{vertical ? m.taller(label) : m.wider(label)}</MenuItem>
                    <MenuItem id="shrink">{vertical ? m.shorter(label) : m.narrower(label)}</MenuItem>
                    <MenuItem id="equal">{m.equal}</MenuItem>
                    {clamp(defaultSize) !== clamp(50) && <MenuItem id="reset">{m.reset}</MenuItem>}
                    {collapsible && <MenuItem id="hide">{m.hide(label)}</MenuItem>}
                  </Menu>
                </Popover>
              </>
            )}
          </span>
        </div>
        <div className="able-SplitPane-pane" data-pane="secondary">
          {children}
        </div>
      </div>
    </div>
  );
}
