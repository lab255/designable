'use client';

import {
  cloneElement, isValidElement, useCallback, useId, useLayoutEffect, useRef, useState, useSyncExternalStore,
  type HTMLAttributes, type ReactNode, type Ref,
} from 'react';
import { useLocale } from 'react-aria-components';
import { useKit } from '../../react/provider/DesignProvider';
import { cx } from '../../react/shared';
import { TextMorph } from '../../react/text-morph/TextMorph';
import { useMergedRef } from '../../react/useMergedRef';
import type { Strings } from '../../react/messages/catalogue';
import { useMessages } from '../../react/messages/Messages';
import { useAgentContext, useDescription } from '../core/AgentProvider';
import { targetFocus } from '../core/registry';
import type { AgentValue } from '../core/types';
import { formatAgentValue } from '../diff/AgentDiff';
import { targetDescription } from './description';
import { AgentBadge } from './AgentBadge';

export { AgentBadge, type AgentBadgeProps } from './AgentBadge';

interface TargetOptions {
  label: string;
  focusTarget?: () => HTMLElement | null;
  strings?: Strings<'agentTarget'>;
  /** Draw the hairline only. Child targets own the badges. */
  container?: boolean;
  badge?: 'auto' | 'none';
}

function focusOf(node: HTMLElement, resolve?: () => HTMLElement | null) {
  const focus = resolve?.() ?? targetFocus(node);
  return focus.closest('.able-AgentBadge') ? node : focus;
}

/** Spread props on the element that owns the mark, even when recycled by a virtualizer.
 * ghost is the proposed AgentValue. ghostValue is its formatted text for a value display. */
export function useAgentTarget(id: string, { label, focusTarget, strings, container, badge }: TargetOptions) {
  const { store, name } = useAgentContext();
  const { locale } = useLocale();
  const machine = useKit().purpose === 'machine';
  const m = useMessages('agentTarget', strings);
  const description = useId();
  const record = useSyncExternalStore(store.subscribe, () => store.target(id), () => store.target(id));
  const located = useSyncExternalStore(store.subscribe, () => store.getSnapshot().located === id, () => false);
  const [grid, setGrid] = useState(false);
  const [editing, setEditing] = useState(false);
  const { state, word, summary } = targetDescription(record, label, machine, name, locale, m);
  const shortcut = store.pane?.shortcut;
  const key = typeof shortcut === 'object' && shortcut.key || '.';
  const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
  const hint = machine || container || state === 'looking' ? undefined : grid ? m.context
    : shortcut ? m.shortcut(key, mac) : badge !== 'none' ? m.hint : undefined;
  useDescription(description, summary && [summary, record?.call?.error, hint].filter(Boolean).join(' '));

  const resolve = useRef(focusTarget);
  resolve.current = focusTarget;
  const ref = useCallback((node: HTMLElement | null) => {
    if (!node) return;
    const detach = store.registerAgentTarget(id, node, () => {
      const control = focusOf(node, resolve.current);
      return control === node || resolve.current ? control : null;
    });
    const cell = node.closest<HTMLElement>('[data-grid-column],[role=gridcell],[role=rowheader]');
    setGrid(!!cell);
    const owner = cell ?? node;
    function focus() {
      const active = owner.ownerDocument.activeElement;
      setEditing(!!active && owner.contains(active) && active.matches(
        'input,textarea,select,[contenteditable=true],[role=combobox],[role=slider],[role=switch],[role=checkbox],[role=radio]'));
    }
    function leave(event: FocusEvent) {
      if (owner.contains(event.relatedTarget as Node)) return;
      setEditing(false);
      if (!(event.target as Element).closest('.able-AgentBadge')) store.refresh(id);
    }
    // Native change fires on commit, unlike React's per-keystroke onChange.
    function commit(event: Event) {
      const field = event.target;
      const mark = store.target(id);
      if (mark?.state !== 'question' || !mark.call ||
          !(field instanceof HTMLTextAreaElement || field instanceof HTMLInputElement &&
            ['text', 'search', 'email', 'url', 'tel', 'number'].includes(field.type)) || !field.value.trim()) return;
      store.answerTarget(id, field.value);
    }
    focus();
    owner.addEventListener('focusin', focus);
    owner.addEventListener('focusout', leave);
    owner.addEventListener('change', commit);
    return () => {
      detach();
      owner.removeEventListener('focusin', focus);
      owner.removeEventListener('focusout', leave);
      owner.removeEventListener('change', commit);
    };
  }, [store, id]);

  // Keep help/error ids owned by the control, including across React Aria updates.
  useLayoutEffect(() => {
    const node = store.registry.nodes.get(id);
    if (!record || !node || container) return;
    const control = focusOf(node, resolve.current);
    if (control === node) return;
    const addTabIndex = grid && !control.hasAttribute('tabindex');
    if (addTabIndex) control.tabIndex = -1;
    const add = () => {
      const ids = control.getAttribute('aria-describedby')?.split(/\s+/) ?? [];
      if (!ids.includes(description)) control.setAttribute('aria-describedby', [...ids, description].join(' '));
    };
    add();
    const observer = new MutationObserver(add);
    observer.observe(control, { attributes: true, attributeFilter: ['aria-describedby'] });
    return () => {
      observer.disconnect();
      if (addTabIndex) control.removeAttribute('tabindex');
      const ids = control.getAttribute('aria-describedby')?.split(/\s+/).filter(d => d !== description);
      if (ids?.length) control.setAttribute('aria-describedby', ids.join(' '));
      else control.removeAttribute('aria-describedby');
    };
  }, [record, id, store, description, grid, focusTarget, container]);

  const change = record?.change;
  const pending = state === 'preview' || state === 'proposed' || state === 'applying';
  const ghost = !editing && !container && pending && (!change?.kind || change.kind === 'set') ? change?.after : undefined;
  const secondary = useSyncExternalStore(store.subscribe, () => {
    if (state !== 'applying' || store.getSnapshot().mode !== 'auto') return false;
    for (const [key, mark] of store.getSnapshot().marks) if (mark.state === 'applying') return key !== id;
    return false;
  }, () => false);
  const last = useRef(state);
  const [settling, settle] = useState(false);
  useLayoutEffect(() => {
    const was = last.current;
    last.current = state;
    if (state !== 'changed' || was === 'changed' || was === 'idle' || machine) return;
    const node = store.registry.nodes.get(id);
    if (!node || !Number(getComputedStyle(node).getPropertyValue('--able-expression'))) return;
    settle(true);
    const done = (event: AnimationEvent) => {
      if (event.animationName === 'able-agent-settle') settle(false);
    };
    node.addEventListener('animationend', done);
    return () => node.removeEventListener('animationend', done);
  }, [state, id, store, machine]);
  const props = {
    'data-agent-secondary': secondary || undefined,
    'data-agent-settling': state === 'changed' && settling || undefined,
    ref, 'data-agent-target': id, 'data-agent-state': state, 'data-agent-located': located || undefined,
    'data-agent-container': container || undefined, 'data-agent-kind': pending ? change?.kind : undefined,
    'aria-describedby': record ? description : undefined,
  };
  return { props, state, change, record, word, located, ghost, ghostValue: ghost && formatAgentValue(ghost, locale) };
}

export interface AgentTargetProps extends Omit<HTMLAttributes<HTMLElement>, 'children'>, TargetOptions {
  id: string;
  ref?: Ref<HTMLElement>;
  as?: 'div' | 'span' | 'section' | 'li' | 'td';
  /** Use none for a live value, or when painting a preview yourself. */
  ghost?: 'auto' | 'none';
  /** Fractions of the plot width, from zero to one. */
  region?: { from: number; to: number };
  children?: ReactNode | ((ghostValue: string | undefined, ghost: AgentValue | undefined) => ReactNode);
  render?: (props: HTMLAttributes<HTMLElement> & { ref: Ref<HTMLElement> }) => ReactNode;
}

/** Mark one console value without writing it. Pass a string for automatic stacking,
 * a render function for a custom value display, or a control that takes ghostValue. */
export function AgentTarget({
  id, label, focusTarget, badge = 'auto', as: Tag = 'div', ghost = 'auto', container,
  ref, strings, className, style, region, render, children, ...rest
}: AgentTargetProps) {
  const target = useAgentTarget(id, { label, focusTarget, strings, container, badge });
  const merged = useMergedRef(target.props.ref, ref);
  const expressive = useKit().web.expression === 'expressive';
  const value = ghost === 'auto' ? target.ghostValue : undefined;
  const plain = typeof children === 'string' || typeof children === 'number';
  let content: ReactNode;
  if (typeof children === 'function') content = children(value, target.ghost);
  else if (plain && ghost === 'auto' && !container) {
    content = <span className="able-AgentTarget-value">
      <span className="able-AgentTarget-real" data-covered={value != null || undefined}>
        {expressive && typeof children === 'string' ? <TextMorph>{children}</TextMorph> : children}
      </span>
      {value != null && <span key={value} className="able-AgentTarget-ghost" aria-hidden>{value}</span>}
    </span>;
  } else if (value != null && isValidElement<{ ghostValue?: unknown }>(children) &&
      typeof children.type === 'function' && 'ghostValue' in children.type) {
    // Opt in on the component type. Never forward unknown props to arbitrary DOM hosts.
    content = cloneElement(children, { ghostValue: children.type.ghostValue === 'position' ? target.ghost?.value : value });
  } else content = children;
  const props = {
    ...rest, ...target.props, ref: merged,
    'aria-describedby': [rest['aria-describedby'], target.props['aria-describedby']].filter(Boolean).join(' ') || undefined,
    'data-band': region ? '' : undefined,
    className: cx('able-AgentTarget', className),
    style: region ? { ...style, insetInlineStart: region.from * 100 + '%', inlineSize: (region.to - region.from) * 100 + '%' } : style,
    children: <>{content}{region && target.record && <span className="able-AgentTarget-band">{label}</span>}
      {!container && badge !== 'none' && <AgentBadge id={id} label={label} strings={strings} />}</>,
  };
  if (render) return render(props);
  return <Tag {...props} ref={merged as Ref<HTMLDivElement> & Ref<HTMLTableCellElement> & Ref<HTMLLIElement>} />;
}
