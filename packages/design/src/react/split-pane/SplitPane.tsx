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
import { Menu, MenuItem, MenuSection } from '../menu/Menu';
import { Popover } from '../popover/Popover';
import { Icon } from '../icon/Icon';
import { cx } from '../shared';

/** A size the separator's menu offers. */
export interface SplitPanePreset {
  /** Size of the leading pane, in percent. */
  size: number;
  label: string;
  /** A line under the label, for what the size is for ("Read and reply side by side"). */
  description?: string;
}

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
  /**
   * Sizes the grip's menu offers, each drawn as a small picture of the split.
   * One third, half and two thirds by default. Sizes outside `minSize` and
   * `maxSize` are offered but disabled.
   */
  presets?: readonly SplitPanePreset[];
  /**
   * Where the grip sits on the separator: `center` (default), or `start`, at
   * the top of a side-by-side split (the start of a stacked one), level with
   * the panes' headers.
   */
  handleAlign?: 'center' | 'start';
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
 * grip opens a menu of sizes (one third, half, two thirds, or your own
 * `presets`) and Hide, so nothing needs a drag. Double-click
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
  presets: presetsProp,
  handleAlign = 'center',
  className,
  strings,
  ...rest
}: SplitPaneProps) {
  const m = useMessages('splitPane', strings);
  const presets = presetsProp ?? [
    { size: 100 / 3, label: m.oneThird },
    { size: 50, label: m.half },
    { size: 200 / 3, label: m.twoThirds },
  ];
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
      data-handle-align={handleAlign}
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
                    disabledKeys={presets.map((p, i) => (p.size < minSize || p.size > maxSize) && 'preset:' + i).filter((k): k is string => !!k)}
                    onAction={(key) => {
                      const k = String(key);
                      if (k.startsWith('preset:')) resize(presets[Number(k.slice(7))]!.size);
                      else if (k === 'reset') resize(defaultSize);
                      else if (k === 'hide') collapse(true);
                      closeMenu();
                    }}
                  >
                    <MenuSection
                      aria-label={m.sizes}
                      selectionMode="single"
                      selectedKeys={presets.map((p, i) => Math.abs(clamp(p.size) - size) < 0.05 && 'preset:' + i).filter((k): k is string => !!k)}
                    >
                      {presets.map((p, i) => (
                        <MenuItem
                          key={i}
                          id={'preset:' + i}
                          textValue={p.label}
                          iconStart={<SplitIcon share={p.size / 100} vertical={vertical} />}
                          description={p.description}
                        >
                          {p.label}
                        </MenuItem>
                      ))}
                    </MenuSection>
                    {(!presets.some((p) => clamp(p.size) === clamp(defaultSize)) || collapsible) && (
                      <MenuSection aria-label={m.more}>
                        {!presets.some((p) => clamp(p.size) === clamp(defaultSize)) && (
                          <MenuItem id="reset" isDisabled={size === clamp(defaultSize)} iconStart={<Icon name="retry" />}>
                            {m.reset}
                          </MenuItem>
                        )}
                        {collapsible && (
                          <MenuItem id="hide" iconStart={<Icon name={vertical ? 'chevron-up' : 'chevron-left'} data-flip="" />}>
                            {m.hide(label)}
                          </MenuItem>
                        )}
                      </MenuSection>
                    )}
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

/**
 * A small picture of a split: the frame of the two panes, with the separator
 * where a preset puts it. Drawn on the icon grid, so it takes the kit's stroke.
 */
function SplitIcon({ share, vertical }: { share: number; vertical: boolean }) {
  const x = Math.round((3.5 + 17 * Math.max(0, Math.min(1, share))) * 100) / 100;
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false" className="able-Icon able-SplitPane-preset" data-size="regular" data-flip="">
      <g transform={vertical ? 'rotate(90 12 12)' : undefined}>
        <path d={'M4.5 5.5h15a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1zM' + x + ' 5.5v13'} />
      </g>
    </svg>
  );
}
