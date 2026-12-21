'use client';

import { useLayoutEffect, useMemo, useRef, useState, type ComponentPropsWithRef, type ReactNode } from 'react';
import { useLocale } from 'react-aria-components';
import { Button, type ButtonProps } from '../../react/button/Button';
import { Icon } from '../../react/icon/Icon';
import { StableLabel } from '../../react/layout/StableLabel';
import { cx, rx } from '../../react/shared';
import { useMessages } from '../../react/messages/Messages';
import type { Strings } from '../../react/messages/catalogue';
import { useAgent, useAgentScope } from '../core/AgentProvider';
import { scopeOf, type ScopeOptions } from '../core/registry';
import type { RevealResult } from '../core/types';

export interface AgentScopeProps extends Omit<ComponentPropsWithRef<'div'>, 'children'>, ScopeOptions {
  id: string;
  strings?: Strings<'agentTarget'>;
  hints?: boolean;
  /** Keep changed rows in place until the view changes, then call release. */
  children?: ReactNode | ((scope: ReturnType<typeof useAgentScope>) => ReactNode);
}
interface HintProps extends Omit<ButtonProps, 'strings'> {
  side: 'above' | 'below';
  targets: string[];
  strings?: Strings<'agentTarget'>;
}

/** Reveal the nearest suggestion beyond an edge of a scrollport. */
function Hint({ side, targets, strings, className, ...rest }: HintProps) {
  const m = useMessages('agentTarget', strings);
  const { show, located } = useAgent();
  const { locale } = useLocale();
  const [result, setResult] = useState<RevealResult>();
  const id = targets[0];
  if (!id) return null;
  return <Button size="small" variant="outline" {...rest} data-side={side}
    data-located={located && targets.includes(located) || undefined}
    className={rx('able-AgentScope-hint', className)}
    iconEnd={<Icon name={side === 'above' ? 'arrow-up' : 'arrow-down'} />}
    onPress={async () => {
      if (result?.status === 'hidden') { result.unhide(); await new Promise(requestAnimationFrame); }
      setResult(await show(id));
    }}>
    {result?.status === 'hidden' ? result.reason + ' · ' + m.unhide :
      result?.status === 'gone' ? result.reason :
      <StableLabel alternate={m.offscreen(88888, side, locale)}>{m.offscreen(targets.length, side, locale)}</StableLabel>}
  </Button>;
}

/** A region that can reveal items even when filtered, collapsed or virtualized. */
export function AgentScope({ id, strings, hints = true, read, reveal, indexOf, ref, children, className, ...rest }: AgentScopeProps) {
  const scope = useAgentScope(id, useMemo(() => ({ read, reveal, indexOf }), [read, reveal, indexOf]));
  const root = useRef<HTMLDivElement>(null);
  const { store, marks, mode, session } = useAgent();
  const interrupted = useRef(false);
  const following = useRef(new WeakMap<HTMLElement, number>());
  useLayoutEffect(() => {
    const port = root.current;
    if (!port || mode !== 'auto') return;
    const doc = port.ownerDocument;
    const editing = () => doc.activeElement?.matches('input, textarea, [contenteditable=true], [role=textbox]');
    interrupted.current = !!editing();
    following.current = new WeakMap();
    const stop = (event: Event) => {
      if (event.type === 'focusin' && !editing()) return;
      if (event.type === 'scroll' && event.target instanceof HTMLElement &&
          following.current.get(event.target) === event.target.scrollTop) {
        following.current.delete(event.target);
        return;
      }
      interrupted.current = true;
    };
    const events = ['wheel', 'touchstart', 'pointerdown', 'keydown', 'scroll', 'focusin'];
    for (const type of events) doc.addEventListener(type, stop, { capture: true, passive: true });
    return () => { for (const type of events) doc.removeEventListener(type, stop, true); };
  }, [mode, session.runId]);
  const active = [...marks].find(([key, mark]) => scopeOf(key) === id && mark.state === 'applying')?.[0];
  // A host may publish the new value synchronously, before run() resolves.
  // Keep the row mounted across that render until the store records success.
  const retained = useMemo(() => {
    const rows = new Set(scope.retained);
    for (const [key, mark] of marks) {
      if (mark.state !== 'applying' || !mark.change || scopeOf(key) !== id) continue;
      const row = key.split('/')[1];
      if (row) rows.add(row);
    }
    return [...rows];
  }, [scope.retained, marks, id]);
  useLayoutEffect(() => {
    if (mode !== 'auto' || !active || interrupted.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const node = store.registry.nodes.get(active);
    const port = root.current;
    if (!port || !node || !port.contains(node) || !Number(getComputedStyle(node).getPropertyValue('--able-expression'))) return;
    // A grid or list may own its own viewport. Stop at the scope boundary
    // even when neither the scope nor its contents can scroll.
    let scroller: HTMLElement = port;
    for (let parent = node.parentElement; parent && parent !== port; parent = parent.parentElement) {
      if (parent.scrollHeight > parent.clientHeight && ['auto', 'scroll', 'overlay'].includes(getComputedStyle(parent).overflowY)) {
        scroller = parent;
        break;
      }
    }
    const bounds = scroller.getBoundingClientRect(), box = node.getBoundingClientRect();
    const style = getComputedStyle(scroller);
    const start = bounds.top + scroller.clientTop;
    const top = start + (parseFloat(style.scrollPaddingTop) || 0);
    const bottom = start + scroller.clientHeight - (parseFloat(style.scrollPaddingBottom) || 0);
    const delta = box.top < top ? box.top - top : Math.max(0, box.bottom - bottom);
    if (delta) {
      const previous = scroller.scrollTop;
      scroller.scrollTop += delta;
      if (scroller.scrollTop !== previous) following.current.set(scroller, scroller.scrollTop);
    }
  }, [active, mode, store, session.runId]);
  const orderOf = useRef(indexOf);
  const updateHints = useRef<() => void>(() => {});
  useLayoutEffect(() => {
    orderOf.current = indexOf;
    updateHints.current();
  }, [marks, indexOf]);
  const [edges, setEdges] = useState({ above: [] as string[], below: [] as string[] });
  useLayoutEffect(() => {
    const element = root.current;
    if (!element || !hints) return;
    const registry = store.registry;
    const visible = new Set<string>();
    const observed = new Map<string, HTMLElement>();
    // Wait for the first visibility sample. Otherwise a hint can briefly
    // advertise the first visible item before the observer reports it.
    let ready = false;
    const update = () => {
      if (!ready) return;
      const ids: string[] = [];
      for (const [key, mark] of store.getSnapshot().marks) {
        if (scopeOf(key) === id && ['proposed', 'question', 'preview', 'conflict', 'failed'].includes(mark.state)) ids.push(key);
      }
      const order = orderOf.current;
      if (order) ids.sort((a, b) => order(a) - order(b));
      const first = order ? Math.min(...Array.from(visible, order)) : Infinity;
      const above: string[] = [], below: string[] = [];
      for (const target of ids) {
        if (visible.has(target)) continue;
        const node = registry.nodes.get(target);
        const before = node && node.getBoundingClientRect().bottom <= element.getBoundingClientRect().top;
        if (before || (order && Number.isFinite(first) && order(target) < first)) above.unshift(target);
        else below.push(target);
      }
      setEdges(prev => prev.above.join() === above.join() && prev.below.join() === below.join() ? prev : { above, below });
    };
    // A grid owns its scrollport. Keep hints inside its body and clear of
    // the toolbar, sticky header and pagination, including after reflow.
    const position = () => {
      const grid = element.querySelector<HTMLElement>('.able-DataGrid-scroll, .able-DataGrid .able-List');
      const bounds = element.getBoundingClientRect();
      const body = grid?.getBoundingClientRect() ?? bounds;
      const header = grid?.querySelector('[role=rowgroup]:has([role=columnheader]), thead');
      const top = Math.max(0, body.top - bounds.top + (header?.getBoundingClientRect().height ?? 0));
      const bottom = Math.max(0, bounds.bottom - body.bottom);
      const first = element.firstElementChild as HTMLElement | null;
      const last = element.lastElementChild as HTMLElement | null;
      if (first) first.style.insetBlockStart = top + 'px';
      if (last) last.style.insetBlockEnd = bottom + 'px';
    };
    const resize = new ResizeObserver(position);
    resize.observe(element);
    const content = element.firstElementChild?.nextElementSibling;
    if (content) resize.observe(content);
    const observer = new IntersectionObserver(entries => {
      ready = true;
      for (const entry of entries) {
        const key = (entry.target as HTMLElement).dataset.agentTarget!;
        if (observed.get(key) !== entry.target) continue;
        if (entry.isIntersecting && entry.intersectionRatio > 0) visible.add(key);
        else visible.delete(key);
      }
      update();
    }, { root: element });
    let frame = 0;
    function observe() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        position();
        for (const [key, node] of observed) {
          if (registry.nodes.get(key) === node) continue;
          observer.unobserve(node);
          observed.delete(key);
          visible.delete(key);
        }
        for (const [key, node] of registry.nodes) {
          if (scopeOf(key) !== id || observed.has(key) || !element?.contains(node)) continue;
          observed.set(key, node);
          observer.observe(node);
        }
        if (!observed.size) ready = true;
        update();
      });
    }
    updateHints.current = update;
    const detach = registry.observe(observe);
    observe();
    return () => { updateHints.current = () => {}; detach(); cancelAnimationFrame(frame); observer.disconnect(); resize.disconnect(); };
  }, [id, hints, store]);
  return <div {...rest} ref={ref} className={cx('able-AgentScope', className)}>
    <div ref={root} className="able-AgentScope-port">
      {hints && <div className="able-AgentScope-edge"><Hint key={edges.above[0]} strings={strings} side="above" targets={edges.above} /></div>}
      {typeof children === 'function' ? children({ ...scope, retained }) : children}
      {hints && <div className="able-AgentScope-edge"><Hint key={edges.below[0]} strings={strings} side="below" targets={edges.below} /></div>}
    </div>
  </div>;
}
