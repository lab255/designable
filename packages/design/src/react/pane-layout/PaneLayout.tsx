'use client';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { useLocale } from 'react-aria-components';
import { useMessages } from '../messages/Messages';
import type { Strings } from '../messages/catalogue';
import { Tabs, TabList, Tab, TabPanel } from '../tabs/Tabs';
import { Menu, MenuItem, MenuSection, MenuHeader, MenuTrigger } from '../menu/Menu';
import { Popover } from '../popover/Popover';
import { Button } from '../button/Button';
import { Icon } from '../icon/Icon';
import { SplitPane, type SplitPanePreset } from '../split-pane/SplitPane';
import { useLiveRegion } from '../live-region/useLiveRegion';
import { cx } from '../shared';
import {
  closePane,
  isPaneLayout,
  movePane,
  paneGroups,
  resizeSplit,
  selectPane,
  selectedPane,
  splitPane,
  type PaneEdge,
  type PaneGroupNode,
  type PaneLayoutNode,
} from './layout';

export * from './layout';

/** One pane: its tab and what it shows. */
export interface PaneDefinition {
  title: string;
  /** A decorative icon before the title. */
  icon?: ReactNode;
  content: ReactNode;
  /** Offer Close in the pane's menu. On by default. */
  closable?: boolean;
}

export interface PaneLayoutProps extends Omit<ComponentPropsWithRef<'div'>, 'children' | 'onChange'> {
  strings?: Strings<'paneLayout'>;
  /** Names the whole workspace for assistive technology. */
  label: string;
  /** Every pane the layout may show, by id. Ids in the layout without an entry here are skipped. */
  panes: Record<string, PaneDefinition>;
  layout?: PaneLayoutNode;
  defaultLayout?: PaneLayoutNode;
  /** Called with the new tree after every change: select, resize, move, split or close. */
  onLayoutChange?: (layout: PaneLayoutNode) => void;
  /** Smallest share of a split, in percent. */
  minSize?: number;
  /** Remember an uncontrolled layout in localStorage under this key. */
  storageKey?: string;
  /** Shown when every pane is closed. */
  emptyState?: ReactNode;
  /** Sizes each separator's menu offers. One third, half and two thirds by default (see `SplitPane`). */
  presets?: readonly SplitPanePreset[];
  /** Where each separator's grip sits: `center` (default) or `start`, level with the groups' tab bars. */
  handleAlign?: 'center' | 'start';
}

type Drop = { group: string; zone: 'tabs'; index: number; offset: number } | { group: string; zone: PaneEdge | 'center' };
type Drag = { pane: string; x: number; y: number; drop?: Drop };

/**
 * A desktop-style workspace: panes in tabbed groups, split side by side or one
 * above the other, resized, reordered and moved between groups. It is for
 * tools where people arrange their own views (an editor, a console, a
 * dashboard builder). Most apps do not need it; put it in `AppShell` with
 * `mainLayout="panes"` only when they do.
 *
 * Drag a tab to reorder it, onto another group's tabs to move it there, or
 * onto an edge of a group to split that group in half. Every drag has a menu
 * command (the button at the end of each group's tabs, or Shift+F10 on a tab)
 * and keys: Alt+Shift+Left or Right moves the tab within its group, F6 and
 * Shift+F6 move between groups, and the arrow keys resize a focused separator.
 * The layout is a plain tree (see `PaneLayoutNode`), controlled or not, that
 * can be stored and restored. Below 45rem every pane joins one tab group.
 */
export function PaneLayout({
  label,
  panes,
  layout: layoutProp,
  defaultLayout,
  onLayoutChange,
  minSize = 15,
  storageKey,
  emptyState,
  presets,
  handleAlign,
  strings,
  className,
  ...rest
}: PaneLayoutProps) {
  const m = useMessages('paneLayout', strings);
  const { direction } = useLocale();
  const rtl = direction === 'rtl';
  const [own, setOwn] = useState<PaneLayoutNode>(
    () => defaultLayout ?? { type: 'group', id: 'group-1', panes: Object.keys(panes) },
  );
  const layout = layoutProp ?? own;
  const latest = useRef(layout);
  latest.current = layout;
  const change = useCallback(
    (next: PaneLayoutNode) => {
      if (next === latest.current) return;
      latest.current = next;
      if (layoutProp === undefined) setOwn(next);
      onLayoutChange?.(next);
    },
    [layoutProp, onLayoutChange],
  );

  const [ready, setReady] = useState<string>();
  useEffect(() => {
    if (!storageKey || layoutProp !== undefined) return;
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
      if (isPaneLayout(saved)) setOwn(saved);
    } catch {}
    setReady(storageKey);
  }, [storageKey, layoutProp]);
  useEffect(() => {
    if (storageKey && ready === storageKey && layoutProp === undefined)
      try {
        localStorage.setItem(storageKey, JSON.stringify(own));
      } catch {}
  }, [ready, storageKey, own, layoutProp]);

  // Each pane's content renders once, into a host element that moves between
  // groups, so moving or splitting a pane keeps its state.
  const hosts = useRef(new Map<string, HTMLElement>());
  const [client, setClient] = useState(false);
  useLayoutEffect(() => setClient(true), []);
  const host = (id: string) => {
    let node = hosts.current.get(id);
    if (!node) {
      node = document.createElement('div');
      node.className = 'able-PaneLayout-host';
      hosts.current.set(id, node);
    }
    return node;
  };

  const root = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLSpanElement>(null);
  const [compact, setCompact] = useState(false);
  useLayoutEffect(() => {
    const node = probe.current!;
    const measure = () => setCompact(node.getClientRects().length > 0);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root.current!);
    return () => observer.disconnect();
  }, []);

  const [live, announce] = useLiveRegion();
  const [menuFor, setMenuFor] = useState<string>();
  const [activeGroup, setActiveGroup] = useState<string>();
  const [drag, setDrag] = useState<Drag>();
  const [focusTarget, setFocusTarget] = useState<{ pane: string }>();
  const [compactSelected, setCompactSelected] = useState<string>();

  const known = (id: string) => panes[id] !== undefined;
  const title = (id: string | undefined) => (id && panes[id]?.title) || '';
  const groups = paneGroups(layout)
    .map((g) => ({ ...g, panes: g.panes.filter(known) }))
    .filter((g, _, all) => g.panes.length || all.length === 1);

  // Focus the tab of a pane that a command moved, once the new tree is on screen.
  useEffect(() => {
    if (!focusTarget) return;
    const find = () =>
      root.current?.querySelector(`[data-pane-tab="${CSS.escape(focusTarget.pane)}"]`)?.closest<HTMLElement>('[role="tab"]');
    find()?.focus();
    // The tab list may rebuild its rows a frame later, and a closing menu
    // hands focus back to its button; take focus back from either.
    const retry = () => {
      const again = find();
      const active = document.activeElement;
      const lost = !active || active === document.body || (active.matches('.able-PaneLayout-more') && root.current?.contains(active));
      if (again && document.activeElement !== again && lost) again.focus();
    };
    const timers = [0, 60, 320].map((ms) => setTimeout(retry, ms));
    return () => timers.forEach(clearTimeout);
  }, [focusTarget]);

  function act(command: string, pane: string, group: PaneGroupNode) {
    const t = title(pane);
    const at = group.panes.indexOf(pane);
    const others = groups.filter((g) => g.id !== group.id);
    let next = latest.current;
    if (command === 'split-end' || command === 'split-bottom') {
      next = splitPane(next, pane, group.id, command === 'split-end' ? 'end' : 'bottom');
      announce(m.splitTo(t, command === 'split-end' ? (rtl ? 'left' : 'right') : 'below'));
    } else if (command === 'earlier' || command === 'later') {
      const to = command === 'earlier' ? at - 1 : at + 2;
      if (to < 0 || to > group.panes.length) return;
      next = movePane(next, pane, group.id, to);
      announce(m.position(t, command === 'earlier' ? at : at + 2, group.panes.length));
    } else if (command.startsWith('to:')) {
      const target = others.find((g) => g.id === command.slice(3));
      if (!target) return;
      next = movePane(next, pane, target.id);
      announce(m.movedTo(t, title(selectedPane(target))));
    } else if (command === 'close') {
      next = closePane(next, pane);
      announce(m.closed(t));
      const after = paneGroups(next).find((g) => g.id === group.id) ?? paneGroups(next)[0];
      const show = after && selectedPane(after);
      change(next);
      if (show) setFocusTarget({ pane: show });
      else root.current?.focus();
      return;
    } else return;
    change(next);
    setFocusTarget({ pane });
  }

  // Drag a tab: reorder, move to another group, or split a group at an edge.
  function startDrag(e: ReactPointerEvent, pane: string) {
    if (e.button !== 0 || e.pointerType === 'touch' || compact) return;
    const x0 = e.clientX;
    const y0 = e.clientY;
    let started = false;
    let current: Drag | undefined;
    const at = (x: number, y: number): Drop | undefined => {
      const hit = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-pane-group]');
      if (!hit || !root.current?.contains(hit)) return undefined;
      const group = hit.dataset.paneGroup!;
      const from = groupOfPaneIn(pane);
      const bar = hit.querySelector<HTMLElement>('.able-PaneLayout-bar')!;
      const b = bar.getBoundingClientRect();
      if (y <= b.bottom) {
        const tabs = [...bar.querySelectorAll<HTMLElement>('[role="tab"]')];
        const rects = tabs.map((t) => t.getBoundingClientRect());
        let index = rects.filter((r) => (rtl ? x < r.left + r.width / 2 : x > r.left + r.width / 2)).length;
        const edge = index < rects.length ? (rtl ? rects[index]!.right : rects[index]!.left) : rtl ? rects.at(-1)?.left ?? b.right : rects.at(-1)?.right ?? b.left;
        const offset = rtl ? b.right - edge : edge - b.left;
        const own = from?.id === group ? from.panes.indexOf(pane) : -1;
        if (own >= 0 && (index === own || index === own + 1)) return { group, zone: 'tabs', index: own, offset: -1 };
        return { group, zone: 'tabs', index, offset };
      }
      const body = hit.querySelector<HTMLElement>('.able-PaneLayout-body')!.getBoundingClientRect();
      const fx = (x - body.left) / body.width;
      const fy = (y - body.top) / body.height;
      const edges: [PaneEdge, number][] = [
        [rtl ? 'end' : 'start', fx],
        [rtl ? 'start' : 'end', 1 - fx],
        ['top', fy],
        ['bottom', 1 - fy],
      ];
      const [edge, distance] = edges.sort((p, q) => p[1] - q[1])[0]!;
      const alone = from?.id === group && from.panes.length < 2;
      if (distance < 0.25 && !alone) return { group, zone: edge };
      return from?.id === group ? undefined : { group, zone: 'center' };
    };
    const move = (ev: PointerEvent) => {
      if (!started) {
        if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
        started = true;
      }
      current = { pane, x: ev.clientX, y: ev.clientY, drop: at(ev.clientX, ev.clientY) };
      setDrag(current);
    };
    const stop = (commit: boolean) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', key, true);
      setDrag(undefined);
      const drop = current?.drop;
      if (!commit || !drop) return;
      const t = title(pane);
      if (drop.zone === 'tabs') {
        if (drop.offset < 0) return;
        change(movePane(latest.current, pane, drop.group, drop.index));
        const target = paneGroups(latest.current).find((g) => g.id === drop.group);
        announce(target ? m.position(t, target.panes.indexOf(pane) + 1, target.panes.length) : '');
      } else if (drop.zone === 'center') {
        const target = paneGroups(latest.current).find((g) => g.id === drop.group);
        change(movePane(latest.current, pane, drop.group));
        announce(m.movedTo(t, title(target && selectedPane(target))));
      } else {
        change(splitPane(latest.current, pane, drop.group, drop.zone));
        const side = drop.zone === 'top' ? 'above' : drop.zone === 'bottom' ? 'below' : (drop.zone === 'end') !== rtl ? 'right' : 'left';
        announce(m.splitTo(t, side));
      }
    };
    const up = () => stop(started);
    const cancel = () => stop(false);
    const key = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && started) {
        ev.preventDefault();
        ev.stopPropagation();
        stop(false);
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', key, true);
  }
  function groupOfPaneIn(pane: string) {
    return paneGroups(latest.current).find((g) => g.panes.includes(pane));
  }

  function onGroupKeyDown(e: ReactKeyboardEvent, group: PaneGroupNode) {
    const tab = (e.target as HTMLElement).closest?.('[role="tab"]');
    const pane = tab?.querySelector<HTMLElement>('[data-pane-tab]')?.dataset.paneTab;
    if (!pane) return;
    if ((e.key === 'F10' && e.shiftKey) || e.key === 'ContextMenu') {
      e.preventDefault();
      if (selectedPane(group) !== pane) change(selectPane(latest.current, pane));
      setMenuFor(group.id);
    } else if (e.altKey && e.shiftKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !compact) {
      e.preventDefault();
      e.stopPropagation();
      act((e.key === 'ArrowLeft') !== rtl ? 'earlier' : 'later', pane, group);
    }
  }

  function onRootKeyDown(e: ReactKeyboardEvent) {
    if (e.key !== 'F6' || compact) return;
    const sections = [...root.current!.querySelectorAll<HTMLElement>('[data-pane-group]')];
    if (sections.length < 2) return;
    const at = sections.findIndex((s) => s.contains(document.activeElement));
    const next = sections[(at + (e.shiftKey ? -1 : 1) + sections.length) % sections.length]!;
    e.preventDefault();
    next.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus();
  }

  function renderGroup(group: PaneGroupNode, index: number, flat?: boolean) {
    const ids = group.panes;
    const selected = flat ? (compactSelected && ids.includes(compactSelected) ? compactSelected : selectedPane(group)) : selectedPane(group);
    const others = groups.filter((g) => g.id !== group.id);
    const at = selected ? ids.indexOf(selected) : -1;
    const def = selected ? panes[selected] : undefined;
    const dropHere = drag?.drop?.group === group.id ? drag.drop : undefined;
    const disabled = [
      ids.length < 2 && 'split-end',
      ids.length < 2 && 'split-bottom',
      at <= 0 && 'earlier',
      at >= ids.length - 1 && 'later',
    ].filter((k): k is string => !!k);
    return (
      <section
        key={group.id}
        className="able-PaneLayout-group"
        data-pane-group={group.id}
        data-active={(!flat && activeGroup === group.id) || undefined}
        aria-label={flat ? undefined : m.group(index + 1)}
        onFocus={() => setActiveGroup(group.id)}
      >
        {ids.length === 0 ? (
          <div className="able-PaneLayout-empty">{emptyState ?? m.empty}</div>
        ) : (
          <Tabs
            className="able-PaneLayout-tabs"
            selectedKey={selected}
            onSelectionChange={(key) => (flat ? setCompactSelected(String(key)) : change(selectPane(latest.current, String(key))))}
          >
            <div className="able-PaneLayout-bar" onKeyDownCapture={(e) => onGroupKeyDown(e, group)}>
              <TabList aria-label={flat ? label : m.group(index + 1)} className="able-PaneLayout-tablist">
                {ids.map((id) => (
                  <Tab key={id} id={id} className="able-PaneLayout-tab">
                    <span
                      className="able-PaneLayout-tabLabel"
                      data-pane-tab={id}
                      data-dragging={drag?.pane === id || undefined}
                      onPointerDown={(e) => startDrag(e, id)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        change(selectPane(latest.current, id));
                        setMenuFor(group.id);
                      }}
                    >
                      {panes[id]!.icon && <span className="able-PaneLayout-icon" aria-hidden="true">{panes[id]!.icon}</span>}
                      {panes[id]!.title}
                    </span>
                  </Tab>
                ))}
              </TabList>
              {dropHere?.zone === 'tabs' && dropHere.offset >= 0 && (
                <span className="able-PaneLayout-insert" style={{ insetInlineStart: dropHere.offset }} aria-hidden="true" />
              )}
              <MenuTrigger isOpen={menuFor === group.id} onOpenChange={(open) => setMenuFor(open ? group.id : undefined)}>
                <Button className="able-PaneLayout-more" variant="ghost" size="small" iconOnly aria-label={m.actions(def?.title ?? '')}>
                  <Icon name="more" />
                </Button>
                <Popover placement="bottom end">
                  <Menu
                    aria-label={m.actions(def?.title ?? '')}
                    disabledKeys={disabled}
                    onAction={(key) => {
                      const k = String(key);
                      if (!selected) return;
                      if (flat) {
                        if (k === 'close') {
                          const t = title(selected);
                          const next = closePane(latest.current, selected);
                          const rest = paneGroups(next).flatMap((g) => g.panes);
                          const show = rest[Math.min(at, rest.length - 1)];
                          setCompactSelected(show);
                          change(next);
                          announce(m.closed(t));
                          if (show) setFocusTarget({ pane: show });
                        }
                        return;
                      }
                      act(k, selected, group);
                    }}
                  >
                    {!flat && (
                      <MenuSection>
                        <MenuItem id="split-end">{rtl ? m.splitLeft : m.splitRight}</MenuItem>
                        <MenuItem id="split-bottom">{m.splitDown}</MenuItem>
                      </MenuSection>
                    )}
                    {!flat && (
                      <MenuSection>
                        <MenuItem id="earlier">{m.moveLeft}</MenuItem>
                        <MenuItem id="later">{m.moveRight}</MenuItem>
                      </MenuSection>
                    )}
                    {!flat && others.length > 0 && (
                      <MenuSection>
                        <MenuHeader>{m.moveToHeading}</MenuHeader>
                        {others.map((g) => (
                          <MenuItem key={g.id} id={'to:' + g.id}>
                            {m.moveTo(title(selectedPane(g)))}
                          </MenuItem>
                        ))}
                      </MenuSection>
                    )}
                    {def?.closable !== false && (
                      <MenuSection>
                        <MenuItem id="close">{m.close}</MenuItem>
                      </MenuSection>
                    )}
                  </Menu>
                </Popover>
              </MenuTrigger>
            </div>
            <div className="able-PaneLayout-body">
              {ids.map((id) => (
                <TabPanel key={id} id={id} shouldForceMount className="able-PaneLayout-panel">
                  {client ? <Slot node={host(id)} /> : panes[id]!.content}
                </TabPanel>
              ))}
              {dropHere && dropHere.zone !== 'tabs' && <span className="able-PaneLayout-drop" data-zone={dropHere.zone} aria-hidden="true" />}
            </div>
          </Tabs>
        )}
      </section>
    );
  }

  function renderNode(node: PaneLayoutNode): ReactNode {
    if (node.type === 'group') {
      const group = groups.find((g) => g.id === node.id);
      return group ? renderGroup(group, groups.indexOf(group)) : null;
    }
    const a = renderNode(node.children[0]);
    const b = renderNode(node.children[1]);
    if (!a || !b) return a ?? b;
    // Name a separator by what it sizes: every group on its leading side, so nested separators differ.
    const lead = paneGroups(node.children[0])
      .map((g) => ({ ...g, panes: g.panes.filter(known) }))
      .filter((g) => g.panes.length)
      .map((g) => title(selectedPane(g)));
    return (
      <SplitPane
        key={node.id}
        className="able-PaneLayout-split"
        label={m.side(lead)}
        orientation={node.orientation}
        fill
        reflow="none"
        collapsible={false}
        minSize={minSize}
        maxSize={100 - minSize}
        size={node.size}
        defaultSize={50}
        onSizeChange={(size) => change(resizeSplit(latest.current, node.id, size))}
        presets={presets}
        handleAlign={handleAlign}
        primary={a}
      >
        {b}
      </SplitPane>
    );
  }

  const all = groups.flatMap((g) => g.panes);
  return (
    <div
      {...rest}
      ref={root}
      role="region"
      aria-label={label}
      tabIndex={-1}
      className={cx('able-PaneLayout', className)}
      data-compact={compact || undefined}
      data-dragging={drag ? true : undefined}
      onKeyDown={onRootKeyDown}
    >
      <span ref={probe} className="able-PaneLayout-probe" aria-hidden="true" />
      {compact
        ? renderGroup({ type: 'group', id: groups[0]?.id ?? 'group-1', panes: all, selected: selectedPane(groups.find((g) => g.id === activeGroup) ?? groups[0] ?? { type: 'group', id: '', panes: [] }) }, 0, true)
        : renderNode(layout)}
      {client && all.map((id) => createPortal(panes[id]!.content, host(id), id))}
      {drag && (
        <span className="able-PaneLayout-ghost" style={{ left: drag.x, top: drag.y }} aria-hidden="true">
          {title(drag.pane)}
        </span>
      )}
      {live}
    </div>
  );
}

/** Puts a pane's host element in this panel, and leaves it for the next panel to take. */
function Slot({ node }: { node: HTMLElement }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const slot = ref.current!;
    slot.appendChild(node);
    return () => {
      if (node.parentNode === slot) slot.removeChild(node);
    };
  }, [node]);
  return <div ref={ref} className="able-PaneLayout-slot" />;
}
