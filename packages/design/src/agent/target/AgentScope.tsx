'use client';

import { useLayoutEffect, useRef, useState, type ComponentPropsWithRef } from 'react';
import { useLocale } from 'react-aria-components';
import { Button, type ButtonProps } from '../../react/button/Button';
import { Icon } from '../../react/icon/Icon';
import { cx, rx } from '../../react/shared';
import { useMessages } from '../../react/messages/Messages';
import type { Strings } from '../../react/messages/catalogue';
import { useAgent, useAgentScope } from '../core/AgentProvider';
import { scopeOf, type ScopeOptions } from '../core/registry';
import type { RevealResult } from '../core/types';

export interface AgentScopeProps extends ComponentPropsWithRef<'div'>, ScopeOptions {
  id: string;
  strings?: Strings<'agentTarget'>;
  hints?: boolean;
}
export interface AgentOffscreenHintProps extends Omit<ButtonProps, 'strings'> {
  side: 'above' | 'below';
  targets: string[];
  strings?: Strings<'agentTarget'>;
}

/** Reveal the nearest suggestion beyond an edge of a scrollport. */
export function AgentOffscreenHint({ side, targets, strings, className, ...rest }: AgentOffscreenHintProps) {
  const m = useMessages('agentTarget', strings);
  const { show, located } = useAgent();
  const { locale } = useLocale();
  const [result, setResult] = useState<RevealResult>();
  const id = targets[0];
  if (!id) return null;
  return <Button size="small" variant="outline" {...rest} data-side={side}
    data-located={located && targets.includes(located) || undefined}
    className={rx('able-AgentOffscreenHint', className)}
    iconEnd={<Icon name={side === 'above' ? 'arrow-up' : 'arrow-down'} />}
    onPress={async () => {
      if (result?.status === 'hidden') { result.unhide(); await new Promise(requestAnimationFrame); }
      setResult(await show(id));
    }}>
    {result?.status === 'hidden' ? result.reason + ' · ' + m.unhide :
      result?.status === 'gone' ? result.reason : m.offscreen(targets.length, side, locale)}
  </Button>;
}

/** A region that can reveal items even when filtered, collapsed or virtualized. */
export function AgentScope({ id, strings, hints = true, reveal, indexOf, ref, children, className, ...rest }: AgentScopeProps) {
  useAgentScope(id, { reveal, indexOf });
  const root = useRef<HTMLDivElement>(null);
  const { store, changes } = useAgent();
  const [edges, setEdges] = useState({ above: [] as string[], below: [] as string[] });
  useLayoutEffect(() => {
    const element = root.current;
    if (!element || !hints) return;
    const registry = store.registry;
    const visible = new Set<string>();
    const ids = [...new Set([...changes.values()].filter(r => scopeOf(r.change.target) === id && r.status === 'suggested').map(r => r.change.target))];
    const order = indexOf ?? ((target: string) => ids.indexOf(target));
    const update = () => {
      const mounted = [...registry.nodes.keys()].filter(k => scopeOf(k) === id);
      const first = Math.min(...mounted.filter(k => visible.has(k)).map(order));
      const above: string[] = [], below: string[] = [];
      for (const target of ids.sort((a,b) => order(a) - order(b))) {
        if (visible.has(target)) continue;
        const node = registry.nodes.get(target);
        const before = node && node.getBoundingClientRect().bottom <= element.getBoundingClientRect().top;
        if (before || (Number.isFinite(first) && order(target) < first)) above.unshift(target);
        else below.push(target);
      }
      setEdges(prev => prev.above.join() === above.join() && prev.below.join() === below.join() ? prev : { above, below });
    };
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const key = (entry.target as HTMLElement).dataset.agentTarget!;
        if (entry.isIntersecting) visible.add(key);
        else visible.delete(key);
      }
      update();
    }, { root: element });
    let frame = 0;
    function observe() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        observer.disconnect();
        visible.clear();
        for (const [key, node] of registry.nodes) if (scopeOf(key) === id) observer.observe(node);
        if (![...registry.nodes.keys()].some(key => scopeOf(key) === id)) update();
      });
    }
    const detach = registry.observe(observe);
    observe();
    return () => { detach(); cancelAnimationFrame(frame); observer.disconnect(); };
  }, [id, hints, store, changes, indexOf]);
  return <div {...rest} ref={ref} className={cx('able-AgentScope', className)}>
    {hints && <div className="able-AgentScope-edge"><AgentOffscreenHint key={edges.above[0]} strings={strings} side="above" targets={edges.above} /></div>}
    <div ref={root} className="able-AgentScope-port">{children}</div>
    {hints && <div className="able-AgentScope-edge"><AgentOffscreenHint key={edges.below[0]} strings={strings} side="below" targets={edges.below} /></div>}
  </div>;
}
