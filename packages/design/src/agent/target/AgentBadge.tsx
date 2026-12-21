'use client';

import { useCallback, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type Ref } from 'react';
import { usePress } from 'react-aria/usePress';
import { Button as AriaButton, useLocale, type ButtonProps } from 'react-aria-components';
import { ButtonSpinner } from '../../react/button/Button';
import { Icon } from '../../react/icon/Icon';
import type { Strings } from '../../react/messages/catalogue';
import { useMessages } from '../../react/messages/Messages';
import { Popover } from '../../react/popover/Popover';
import { useKit } from '../../react/provider/DesignProvider';
import { cx } from '../../react/shared';
import { useMergedRef } from '../../react/useMergedRef';
import { useAgentContext } from '../core/AgentProvider';
import type { AgentStore } from '../core/store';
import type { AgentMark } from '../core/marks';
import { AgentTether } from './AgentTether';
import { targetDescription } from './description';

export interface AgentBadgeProps extends Omit<ButtonProps, 'className' | 'children'> {
  id: string;
  label?: string;
  className?: string;
  ref?: Ref<HTMLButtonElement>;
  strings?: Strings<'agentTarget'>;
}

// Keep passive pointing separate from locate(), which belongs to the pane.
// Each provider has one owner, including when several consoles share a document.
type Owner = { close(): void; engaged(): boolean };
const owners = new WeakMap<AgentStore, Owner>();
const arrivals = new WeakMap<AgentStore, WeakSet<object>>();

/** Place in an existing action slot when the target uses badge="none".
 * In grids the cell owns keyboard interaction. On machines this is a label. */
export function AgentBadge(props: AgentBadgeProps) {
  const { store } = useAgentContext();
  const record = useSyncExternalStore(store.subscribe, () => store.target(props.id), () => store.target(props.id));
  if (!record || record.state === 'looking') return null;
  return <Badge {...props} record={record} />;
}

function Badge({ id, label, strings, record, className, ref, ...rest }: AgentBadgeProps & { record: AgentMark }) {
  const { store, name } = useAgentContext();
  const machine = useKit().purpose === 'machine';
  const { locale } = useLocale();
  const m = useMessages('agentTarget', strings);
  const { state, change, call } = record;
  const { word, title, who } = targetDescription(record, label ?? change?.label ?? id, machine, name, locale, m);
  const located = useSyncExternalStore(store.subscribe, () => store.getSnapshot().located === id, () => false);
  const [grid, setGrid] = useState(false);
  const [open, setOpen] = useState(false);
  const dialogId = useId();
  const anchor = useRef<HTMLElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const pin = useRef<HTMLSpanElement>(null);
  const merged = useMergedRef<HTMLButtonElement>(pin as Ref<HTMLButtonElement>, ref);
  const entering = useRef(false);
  const pinned = useRef(false);
  const hovering = useRef(false);
  const restoring = useRef(false);
  const [owner] = useState<Owner>(() => ({
    close() {
      if (owners.get(store) === owner) owners.delete(store);
      hovering.current = false;
      entering.current = false;
      pinned.current = false;
      setOpen(false);
    },
    engaged: () => pinned.current || !!dialog.current?.contains(document.activeElement) || entering.current,
  }));
  const show = useCallback((enter = false) => {
    if (machine || (restoring.current && !enter) || !anchor.current) return;
    const previous = owners.get(store);
    if (previous && previous !== owner) {
      if (!enter && previous.engaged()) return;
      previous.close();
    }
    owners.set(store, owner);
    setOpen(true);
    if (enter) {
      pinned.current = true;
      entering.current = true;
      if (dialog.current) {
        dialog.current.focus({ preventScroll: true });
        entering.current = false;
      }
    }
  }, [machine, store, owner]);
  const attach = useCallback((node: HTMLDivElement | null) => {
    dialog.current = node;
    if (node && entering.current) {
      node.focus({ preventScroll: true });
      entering.current = false;
    }
  }, []);
  const close = useCallback((restore = false) => {
    owner.close();
    if (!restore) return;
    restoring.current = true;
    requestAnimationFrame(() => {
      const item = store.registry.nodes.get(id)?.closest<HTMLElement>('.able-ListItem');
      if (item) {
        // Establish the collection's focused key before focusing a nested value.
        item.focus({ preventScroll: true });
        requestAnimationFrame(() => {
          if (document.activeElement === item) store.registry.focusTarget(id);
          restoring.current = false;
        });
        return;
      }
      const control = store.registry.focusTarget(id);
      const row = control?.closest('[role=row]');
      requestAnimationFrame(() => {
        if (row && document.activeElement === row) control?.focus({ preventScroll: true });
        restoring.current = false;
      });
    });
  }, [store, id, owner]);
  const { pressProps, isPressed } = usePress({ ref: pin, preventFocusOnPress: true, onPress: () => show(true) });
  useLayoutEffect(() => {
    if (machine) return;
    const node = store.registry.nodes.get(id) ?? pin.current?.closest<HTMLElement>('[data-agent-target]');
    if (!node) return;
    const cell = node.closest<HTMLElement>('[data-grid-column],[role=gridcell],[role=rowheader]');
    const target = cell ?? node;
    anchor.current = target;
    setGrid(!!cell);
    const row = cell?.closest<HTMLElement>('[role=row],.able-ListItem');
    function review(event: Event) {
      if (event instanceof KeyboardEvent && !(event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10'))) return;
      event.preventDefault();
      event.stopPropagation();
      show(true);
    }
    function reviewRow(event: KeyboardEvent) {
      if (event.target === row && row?.querySelector('.able-AgentBadge') === pin.current) review(event);
    }
    function point(event: PointerEvent | FocusEvent) {
      if (event instanceof PointerEvent && event.pointerType === 'touch') return;
      show();
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented || owners.get(store) !== owner || !target.contains(event.target as Node)) return;
      if ((event.target as Element).closest('[aria-expanded=true]:not(.able-AgentBadge)')) return;
      // React Aria handles editable controls and nested overlays first.
      queueMicrotask(() => {
        if (!event.defaultPrevented && !event.cancelBubble && owners.get(store) === owner) close();
      });
    }
    function blur(event: FocusEvent) {
      const next = event.relatedTarget as Node | null;
      if (next && !target.contains(next) && !dialog.current?.contains(next) && !owner.engaged()) {
        close();
      }
    }
    function leave() {
      // Allow traversal of the outline gap on the way into the popover.
      // This is pointer travel time, independent of animation preferences.
      setTimeout(() => {
        if (owners.get(store) !== owner || owner.engaged() || store.getSnapshot().located === id ||
            target.contains(document.activeElement) || hovering.current) return;
        close();
      }, 300);
    }
    target.addEventListener('pointerenter', point);
    target.addEventListener('pointerleave', leave);
    target.addEventListener('focusin', point);
    target.addEventListener('focusout', blur);
    // Listen after React's delegated key handler. A control can consume
    // Escape without also dismissing its supporting detail.
    target.ownerDocument.addEventListener('keydown', escape);
    cell?.addEventListener('keydown', review, true);
    cell?.addEventListener('contextmenu', review);
    row?.addEventListener('keydown', reviewRow, true);
    return () => {
      target.removeEventListener('pointerenter', point);
      target.removeEventListener('pointerleave', leave);
      target.removeEventListener('focusin', point);
      target.removeEventListener('focusout', blur);
      target.ownerDocument.removeEventListener('keydown', escape);
      cell?.removeEventListener('keydown', review, true);
      cell?.removeEventListener('contextmenu', review);
      row?.removeEventListener('keydown', reviewRow, true);
      if (owners.get(store) === owner) owners.delete(store);
      anchor.current = null;
    };
  }, [store, machine, id, owner, show, close]);
  useLayoutEffect(() => {
    const target = anchor.current;
    if (!target || machine) return;
    const visible = () => {
      const box = target.getBoundingClientRect();
      if (!box.width || box.bottom <= 0 || box.top >= innerHeight) return false;
      return target.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
    };
    if (located) {
      if (visible() || target.contains(document.activeElement)) show();
      return () => { if (!owner.engaged()) close(); };
    }
    if (call?.status !== 'awaiting' || store.pane?.element() || !visible()) return;
    const first = store.getSnapshot().calls.find(c => c.turnId === call.turnId && c.changes.length);
    if (first && (first !== call || first.changes[0]?.target !== id)) return;
    const seen = arrivals.get(store) ?? new WeakSet();
    arrivals.set(store, seen);
    if (!seen.has(call)) { seen.add(call); show(); }
  }, [machine, store, id, located, call, show, owner, close]);

  const badge = state === 'evidence' && record.number ? new Intl.NumberFormat(locale).format(record.number)
    : change?.kind === 'add' && state !== 'changed' ? m.add : word;
  // Keep the hit area inside the host. If the label takes the last
  // available line, put a compact action in the input's trailing space.
  useLayoutEffect(() => {
    const button = pin.current;
    const host = button?.parentElement;
    if (!button || grid || !host?.classList.contains('able-AgentTarget')) return;
    const caption = host.querySelector<HTMLElement>('.able-Field-label, .able-Switch-label, .able-Checkbox-label');
    if (!caption) return;
    const fit = () => {
      button.removeAttribute('data-compact');
      button.style.removeProperty('inset-block-start');
      const range = host.ownerDocument.createRange();
      range.selectNodeContents(caption);
      const collides = () => {
        const box = button.getBoundingClientRect();
        return [...range.getClientRects()].some(r => r.top < box.bottom && r.bottom > box.top && r.left < box.right && r.right > box.left);
      };
      if (!collides()) return;
      button.setAttribute('data-compact', '');
      const field = host.querySelector<HTMLElement>('.able-Field-control');
      if (collides() && field) button.style.insetBlockStart = field.offsetTop + 'px';
    };
    fit();
    const resize = new ResizeObserver(fit);
    resize.observe(host);
    resize.observe(caption);
    return () => resize.disconnect();
  }, [grid, badge, label, machine]);
  const glyph = state === 'applying' ? <ButtonSpinner /> :
    <Icon size="small" name={state === 'preview' || state === 'evidence' ? 'eye' : state === 'question' ? 'question'
      : state === 'conflict' || state === 'failed' ? 'warning' : 'sparkle'} />;
  // Measure the translated labels in one end slot. An external caller's
  // attribution also needs to fit before and after the write.
  const prefix = call?.caller ? call.caller.name + ' · ' : '';
  const reserve = !grid && state !== 'evidence' && badge !== m.add ? [
    ...[machine ? m.proposed : m.proposal, m.applying, m.preview, m.question, m.conflict, m.failed].map(value => prefix + value),
    machine || prefix ? m.by(who) : m.changed,
  ].join('\n') : undefined;
  const content = <>{glyph}<span data-reserve={reserve}>{state !== 'changed' && prefix}
    {badge === m.proposed && !machine ? m.proposal : badge}</span></>;
  const attrs = { className: cx('able-AgentBadge', className), 'data-state': state };
  if (machine) return <span {...attrs} ref={pin} data-machine="" aria-hidden>{content}</span>;
  return <>
    {grid ?
      <span {...pressProps} {...attrs} ref={pin} aria-hidden data-grid="" data-pressed={isPressed || undefined}>{content}</span> :
      <AriaButton {...rest} {...attrs} ref={merged} aria-label={state === 'evidence' && record.number || badge === m.add ? badge + ' · ' + title : title} aria-haspopup="dialog"
        aria-controls={open ? dialogId : undefined} aria-expanded={open} onPress={e => { rest.onPress?.(e); show(true); }}>
        {content}
      </AriaButton>}
    {open && <Popover isOpen isNonModal placement="bottom start" triggerRef={anchor}
      className="able-AgentTether-popover" restoreFocus={() => null}
      shouldCloseOnInteractOutside={element => !anchor.current?.contains(element)}
      onOpenChange={value => { if (!value) close(); }}>
      <div role="dialog" onPointerEnter={() => { hovering.current = true; }}
        onPointerLeave={() => {
          hovering.current = false;
          if (!owner.engaged() && !anchor.current?.contains(document.activeElement) && !located) close();
        }}
        tabIndex={-1} aria-label={title} id={dialogId} ref={attach} className="able-AgentTether"
        onKeyDown={event => {
          if (event.key === 'Escape' && !event.defaultPrevented && dialog.current?.contains(event.target as Node)) {
            event.preventDefault();
            close(true);
          }
        }}>
        <AgentTether key={call?.tool === 'present_options' ? JSON.stringify([call.id, call.optionId]) : call?.id}
          record={record} strings={strings} close={close} />
      </div>
    </Popover>}
  </>;
}
