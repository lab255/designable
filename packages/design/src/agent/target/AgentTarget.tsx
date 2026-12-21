'use client';

import {
  useCallback, useId, useLayoutEffect, useReducer, useRef, useState, useSyncExternalStore,
  type HTMLAttributes, type ReactNode, type Ref,
} from 'react';
import { usePress } from 'react-aria/usePress';
import { Button as AriaButton, Dialog, useLocale, type ButtonProps as AriaButtonProps } from 'react-aria-components';
import { AlertDialog } from '../../react/alert-dialog/AlertDialog';
import { Button, ButtonSpinner } from '../../react/button/Button';
import { Icon } from '../../react/icon/Icon';
import { Popover, PopoverTrigger } from '../../react/popover/Popover';
import { useKit } from '../../react/provider/DesignProvider';
import { cx } from '../../react/shared';
import { useMergedRef } from '../../react/useMergedRef';
import type { Strings } from '../../react/messages/catalogue';
import { useMessages } from '../../react/messages/Messages';
import { useAgentContext, useDescription } from '../core/AgentProvider';
import { scopeOf, targetFocus } from '../core/registry';
import { AgentDiff } from '../diff/AgentDiff';
import type { ChangeRecord } from '../core/types';
import { targetDescription } from './description';

interface TargetOptions {
  label: string;
  focusTarget?: () => HTMLElement | null;
  strings?: Strings<'agentTarget'>;
  dense?: boolean;
}

/** Spread props on the element that owns the mark, even when it is recycled by a virtualizer. */
export function useAgentTarget(id: string, { label, focusTarget, strings, dense }: TargetOptions) {
  const { store, name } = useAgentContext();
  const { locale } = useLocale();
  const { purpose } = useKit();
  const m = useMessages('agentTarget', strings);
  const description = useId();
  const record = useSyncExternalStore(store.subscribe, () => store.target(id), () => store.target(id));
  const located = useSyncExternalStore(store.subscribe, () => store.getSnapshot().located === id, () => false);
  const change = record?.change;
  const { state, word, summary } = targetDescription(record, label, purpose === 'machine', name, locale, m);
  useDescription(description, summary && [summary, record?.error, dense ? m.context : m.hint].filter(Boolean).join(' '));

  const resolve = useRef(focusTarget);
  resolve.current = focusTarget;
  const ref = useCallback((node: HTMLElement | null) => {
    if (!node) return;
    const detach = store.registerAgentTarget(id, node, () => resolve.current?.() ?? null);
    const owner = node.closest<HTMLElement>('[data-grid-column]') ?? node;
    const leave = (event: FocusEvent) => {
      if (owner.contains(event.relatedTarget as Node) || (event.target as Element).closest('.able-AgentMarker')) return;
      const r = store.target(id);
      store.refresh(id);
      if (r?.status === 'applied') store.review(r.change.id);
    };
    owner.addEventListener('focusout', leave);
    return () => { detach(); owner.removeEventListener('focusout', leave); };
  }, [store, id]);

  // The focusable control owns its own help/error ids. Append just ours,
  // including when a field replaces its help or the grid recycles its cell.
  useLayoutEffect(() => {
    if (!record) return;
    let remove: (() => void) | undefined;
    const connect = () => {
      const node = store.registry.nodes.get(id);
      if (!node) return;
      const control = resolve.current?.() ?? targetFocus(node);
      if (control === node) return;
      const addTabIndex = dense && !control.hasAttribute('tabindex');
      if (addTabIndex) control.tabIndex = -1;
      const add = () => {
        const ids = control.getAttribute('aria-describedby')?.split(/\s+/) ?? [];
        if (!ids.includes(description)) control.setAttribute('aria-describedby', [...ids, description].join(' '));
      };
      add();
      const observer = new MutationObserver(add);
      observer.observe(control, { attributes: true, attributeFilter: ['aria-describedby'] });
      remove = () => {
        observer.disconnect();
        if (addTabIndex) control.removeAttribute('tabindex');
        const ids = control.getAttribute('aria-describedby')?.split(/\s+/).filter(d => d !== description);
        if (ids?.length) control.setAttribute('aria-describedby', ids.join(' '));
        else control.removeAttribute('aria-describedby');
      };
    };
    connect();
    return () => remove?.();
  }, [record, id, store, description, dense, focusTarget]);
  const props = {
    ref, 'data-agent-target': id, 'data-agent-state': state, 'data-agent-located': located || undefined,
    'aria-describedby': record ? description : undefined,
  };
  return { props, state, change, record, word, located };
}

export interface AgentTargetProps extends HTMLAttributes<HTMLElement>, TargetOptions {
  id: string;
  ref?: Ref<HTMLElement>;
  as?: 'div' | 'span' | 'section' | 'li' | 'td';
  marker?: 'auto' | 'pin' | 'bar' | 'none';
  /** Fractions of the plot width, from zero to one. */
  region?: { from: number; to: number };
  render?: (props: HTMLAttributes<HTMLElement> & { ref: Ref<HTMLElement> }) => ReactNode;
}

/** Mark a console value without changing it. Use a span inside a grid cell. */
export function AgentTarget({
  id, label, focusTarget, marker = 'auto', as: Tag = 'div', dense = marker === 'bar' || Tag === 'span' || Tag === 'td',
  ref, strings, className, style, region, render, children, ...rest
}: AgentTargetProps) {
  const target = useAgentTarget(id, { label, focusTarget, strings, dense });
  const merged = useMergedRef(target.props.ref, ref);
  const props = {
    ...rest, ...target.props, ref: merged,
    'aria-describedby': [rest['aria-describedby'], target.props['aria-describedby']].filter(Boolean).join(' ') || undefined,
    'data-marker': marker, 'data-dense': dense || undefined, 'data-band': region ? '' : undefined,
    className: cx('able-AgentTarget', className),
    style: region ? { ...style, insetInlineStart: region.from * 100 + '%', inlineSize: (region.to - region.from) * 100 + '%' } : style,
    children: <>{children}{region && <span className="able-AgentTarget-band">{label}</span>}
      {marker !== 'none' && <AgentMarker id={id} dense={dense} strings={strings} />}</>,
  };
  if (render) return render(props);
  return <Tag {...props} ref={merged as Ref<HTMLDivElement> & Ref<HTMLTableCellElement> & Ref<HTMLLIElement>} />;
}

export interface AgentMarkerProps extends Omit<AriaButtonProps, 'className' | 'children'> {
  id: string;
  className?: string;
  ref?: Ref<HTMLButtonElement>;
  dense?: boolean;
  strings?: Strings<'agentTarget'>;
}

/** Review a change beside its value. Machine writes and irreversible actions stay with the host. */
export function AgentMarker({ id, dense, strings, className, ...rest }: AgentMarkerProps) {
  const { store, name } = useAgentContext();
  const offline = useSyncExternalStore(store.subscribe, () => store.getSnapshot().offline, () => store.getSnapshot().offline);
  const m = useMessages('agentTarget', strings);
  const { locale } = useLocale();
  const machine = useKit().purpose === 'machine';
  const r = useSyncExternalStore(store.subscribe, () => store.target(id), () => store.target(id));
  const [open, setOpen] = useState(false);
  // Shift+F10 starts with focus in the protected cell. Recheck once focus
  // moves into the review, without relaxing the store's editing guard.
  const [, recheck] = useReducer((n: number) => n + 1, 0);
  const reviewRef = useCallback((node: HTMLElement | null) => {
    if (!node) return;
    node.addEventListener('focusin', recheck);
    return () => node.removeEventListener('focusin', recheck);
  }, []);
  const [confirming, setConfirming] = useState<ChangeRecord>();
  const proposal = useMessages('agentProposal');
  const pin = useRef<HTMLSpanElement>(null);
  const { pressProps, isPressed } = usePress({ ref: pin, preventFocusOnPress: true, onPress: () => setOpen(true) });
  useLayoutEffect(() => {
    const node = pin.current?.closest<HTMLElement>('[data-agent-target]') ?? store.registry.nodes.get(id);
    if (!node || !dense || !r) return;
    const cell = targetFocus(node);
    const row = cell.closest<HTMLElement>('[role=row]');
    // A GridList may keep focus on the row. Route its context key only
    // when there is one unambiguous marker. Cell keys stay with the cell.
    function reviewRow(event: KeyboardEvent) {
      if (event.target !== row || !row || !pin.current) return;
      const markers = row.querySelectorAll('.able-AgentMarker[data-dense]');
      if (markers.length === 1 && markers[0] === pin.current) review(event);
    }
    function review(event: Event) {
      if (event instanceof KeyboardEvent && !(event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10'))) return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(true);
    }
    cell.addEventListener('keydown', review, true);
    cell.addEventListener('contextmenu', review);
    if (row !== cell) row?.addEventListener('keydown', reviewRow, true);
    return () => {
      cell.removeEventListener('keydown', review, true);
      cell.removeEventListener('contextmenu', review);
      row?.removeEventListener('keydown', reviewRow, true);
    };
  }, [store, dense, id, r]);
  if (!r || r.status === 'undone' || r.status === 'rejected') return null;
  const { change, status, risk } = r;
  const waiting = status === 'accepted' || status === 'applying';
  const applied = status === 'applied';
  const conflict = status === 'conflict';
  const decision = !machine && risk !== 'irreversible' && risk !== 'physical' && status !== 'stale';
  const confirm = store.requiresConfirmation(change.id);
  const available = !open || waiting || !decision ? true : applied
    ? store.canUndo(change.id) : store.canAccept(change.id, { useSuggestion: conflict });
  const reason = offline ? store.strings.offline : available !== true ? available : r.error;
  const word = status === 'accepted' ? m.applying : status === 'suggested' && machine ? m.proposed :
    status === 'applied' ? m.by(name) : m[status];
  const title = m.review(change.label);
  const close = (action: () => unknown) => {
    setOpen(false);
    requestAnimationFrame(() => { action(); store.registry.focusTarget(id, undefined, machine); });
  };
  const submit = () => {
    if (store.getSnapshot().changes.get(change.id) !== r) return;
    // Start before dismissing the popover restores focus to the protected target.
    if (applied) void store.undo(change.id, { confirmed: confirm });
    else void store.accept(change.id, { useSuggestion: conflict, confirmed: confirm });
    setOpen(false);
    requestAnimationFrame(() => store.registry.focusTarget(id, undefined, machine));
  };
  const act = () => confirm ? setConfirming(r) : submit();
  const label = applied ? m.undo : conflict ? m.use : status === 'failed' ? m.retry : m.accept;
  const alert = confirming && <AlertDialog isOpen onOpenChange={value => { if (!value) setConfirming(undefined); }}
    title={label + ' · ' + change.label} description={store.consequence(change.id) ?? proposal.consequential}
    actions={[{ role: 'cancel', label: proposal.cancel }, {
      role: 'default', label, isDisabled: available !== true || offline || r !== confirming,
      onPress: submit,
    }]}>
    <AgentDiff before={applied ? change.after : r.current ?? change.before} after={applied ? change.before : change.after} />
  </AlertDialog>;
  const glyph = <>
    {waiting ? <ButtonSpinner /> : <Icon name={conflict || status === 'stale' ? 'warning' : status === 'failed' ? 'close' : 'sparkle'} />}
    {applied && <Icon name="check" size="small" />}
  </>;
  const review = (
      <Dialog className="able-AgentMarker-review" aria-label={title} ref={reviewRef}>
        <strong>{change.label}</strong>
        <AgentDiff before={r.current ?? change.before} after={change.after} applied={applied} delta limits={change.limits} strings={strings} />
        {change.reason && <span>{change.reason}</span>}
        {applied && r.appliedAt != null && <span>{m.changedAt(name, new Date(r.appliedAt).toLocaleTimeString(locale, { timeStyle: 'short' }))}</span>}
        {reason && <span>{reason}</span>}
        <span className="able-AgentMarker-actions">
          {applied ? <>
            <Button size="small" onPress={() => close(() => store.review(change.id))}>{m.reviewed}</Button>
            {decision && !r.undoUnavailable && <Button size="small" isDisabled={available !== true || offline} onPress={act}>{m.undo}</Button>}
          </> : !waiting && <>
            {decision && <Button size="small" isDisabled={available !== true || offline} onPress={act}>{label}</Button>}
            {conflict && store.options.adapter?.onRevise && <Button size="small" onPress={() => close(() => store.revise(change.id))}>{m.revise}</Button>}
            {decision && !confirm && store.scopes.get(scopeOf(id))?.edit && <Button size="small" onPress={() => close(() => store.edit(change.id))}>{m.edit}</Button>}
            <Button size="small" onPress={() => close(() => store.reject(change.id))}>{conflict ? m.keep : m.reject}</Button>
          </>}
          {store.pane && <Button size="small" variant="ghost" onPress={() => { setOpen(false); store.open(change.id); }}>{m.open(name)}</Button>}
        </span>
      </Dialog>
  );
  // Even a button with tabIndex=-1 takes focus away from a React Aria grid
  // cell. Leave the keyboard interaction on the cell itself.
  if (dense) return <>
    <span {...pressProps} aria-hidden ref={pin} data-dense="" data-pressed={isPressed || undefined}
      className={cx('able-AgentMarker', className)} data-state={status}>{glyph}</span>
    <Popover isNonModal placement="bottom end" triggerRef={pin}
      restoreFocus={() => {
        if (!pin.current) return null;
        const cell = targetFocus(pin.current);
        // GridList restores the focused row on entry. Once its focus manager
        // has settled, return to the labelled value inside that same row.
        const row = cell.closest('[role=row]');
        requestAnimationFrame(() => {
          if (row && document.activeElement === row && cell.isConnected) cell.focus({ preventScroll: true });
        });
        return cell;
      }} isOpen={open} onOpenChange={setOpen}>
      {review}
    </Popover>
    {alert}
  </>;
  return <><PopoverTrigger isOpen={open} onOpenChange={setOpen}>
    <AriaButton {...rest} className={cx('able-AgentMarker', className)} aria-label={title + ' · ' + word} data-state={status}>
      {glyph}<span>{word}</span>
    </AriaButton>
    <Popover isNonModal placement="bottom end">{review}</Popover>
  </PopoverTrigger>{alert}</>;
}
