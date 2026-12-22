'use client';

import { createContext, useContext, useLayoutEffect, useId, useMemo, useRef, useState, type ComponentPropsWithRef, type KeyboardEvent } from 'react';
import { GridListItem, ListLayout, Virtualizer, useLocale } from 'react-aria-components';
import { Button, cx, Inline, List, MenuItem, SplitButton, Stack, Text, TextField, TextMorph, useKit, useMessages, type Strings } from '../../react';
import { RequestHeading } from '../dock/RequestHeading';
import { useAgent } from '../core/AgentProvider';
import { grantable } from '../core/permissions';
import type { AgentCallRecord as Call, CallDecision as CoreDecision, RevealResult } from '../core/types';
import { formatAgentValue } from '../diff/AgentDiff';
import { Parameters, Source } from './Evidence';
import { AgentCall, Diffs, Undo } from './AgentCall';
import { ParametersForm } from './ParametersForm';
import { active, describe, outcome, requestTitle, target, waiting } from './requests';
import { useDecision } from './useDecision';

// An explicit Open from a tether or shortcut can address an unmounted row.
export const RequestedCall = createContext<{ id: string } | undefined>(undefined);

export type CallDecision =
  | Extract<CoreDecision, { decision: 'deny' }>
  | (Extract<CoreDecision, { decision: 'approve' }> & {
      /** True only after the person accepted the confirmation dialog for this exact batch. */
      confirmed?: boolean;
    });

export interface AgentCallGroupProps extends ComponentPropsWithRef<'div'> {
  calls: readonly Call[];
  heading?: string;
  /** Forward each approval’s input, grant and confirmed flag to the store. */
  onDecide?(decisions: Record<string, CallDecision>): void;
  strings?: Strings<'agentCall'>;
}

function tabWithinRow(e: KeyboardEvent<HTMLDivElement>) {
  if (e.key !== 'Tab' || !(e.target instanceof HTMLElement)) return;
  const row = e.target.closest<HTMLElement>('[data-agent-row]');
  if (!row) return;
  const stops = [row, ...row.querySelectorAll<HTMLElement>('button:not(:disabled)')];
  const index = stops.indexOf(e.target);
  const next = stops[index + (e.shiftKey ? -1 : 1)];
  if (index < 0 || !next) return;
  e.stopPropagation();
  e.preventDefault();
  next.focus();
}

/** Decide parallel calls together. Arrow through the rows to point, Enter to visit, Tab to skip or restore. */
export function AgentCallGroup({ calls, heading, onDecide, strings, className, ...rest }: AgentCallGroupProps) {
  const { store, name, located, status, dismissedReviews, locate, show, canApprove, approve, deny, skip, restore, dismiss, handoff, previewInput, mode } = useAgent();
  const m = useMessages('agentCall', strings);
  const { locale } = useLocale();
  const { purpose } = useKit();
  const { submit, dialog } = useDecision(strings);
  const uid = useId();
  const root = useRef<HTMLDivElement>(null);
  const [reason, setReason] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [edit, setEdit] = useState<Call>();
  const [results, setResults] = useState(new Map<string, RevealResult>());
  const layout = useMemo(() => new ListLayout(), []);
  const requested = useContext(RequestedCall);
  const large = calls.length > 8 && calls.every(item => item.tool === calls[0]?.tool);
  const index = requested && calls.findIndex(c => c.id === requested.id);
  useLayoutEffect(() => {
    if (!requested || index == null || index < 3 || !large) return;
    if (!expanded) { setExpanded(true); return; }
    const list = root.current?.querySelector<HTMLElement>('[data-virtual]');
    if (!list) return;
    const revealRow = () => {
      const row = Array.from(list.querySelectorAll<HTMLElement>('[data-agent-row]'))
        .find(node => node.dataset.agentRow === requested.id);
      if (row) {
        row.focus();
        observer.disconnect();
      } else {
        const info = layout.getLayoutInfo(requested.id);
        if (info) list.scrollTop = info.rect.y;
      }
    };
    const observer = new MutationObserver(revealRow);
    observer.observe(list, { childList: true, subtree: true });
    const frame = requestAnimationFrame(revealRow);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [requested, expanded, large, index, layout]);
  const pending = calls.filter(c => waiting(c) && !dismissedReviews.has(c.id));
  const first = pending[0] ?? calls[0];
  if (!first) return null;
  if (!pending.length) return <div {...rest} className={cx('able-AgentCallGroup', className)}>
    <Inline>{outcome(calls, m, locale)}<Undo calls={calls} strings={strings} /></Inline>
    {calls.map(call => <AgentCall key={call.id} call={call} strings={strings} />)}
  </div>;
  const tool = first.executes === 'app' ? store.tool(first.tool) : undefined;
  const ids = pending.map(c => c.id);
  const single = calls.length === 1;
  const conflict = first.status === 'conflict';
  const completed = conflict && first.endedAt != null;
  const preview = first.previewOnly;
  const manual = first.status === 'handoff';
  const grant = !manual && !preview && !conflict && (first.caller || mode === 'assist') && purpose !== 'machine' &&
    tool?.undo && tool.risk === 'reversible' && grantable(tool, store.options.policy) &&
    pending.every(c => c.tool === first.tool && c.executes === 'app' && c.caller?.name === first.caller?.name);
  const title = heading ?? requestTitle(calls, store, name, m);
  const allowed = canApprove(ids, { useSuggestion: conflict });
  const busy = calls.some(c => c.status === 'running');
  const label = conflict ? m.use : preview ? m.apply : single ? m.approve : m.count(ids.length, locale);
  const action = single ? label : <TextMorph reserve={[m.count(1, locale), m.count(calls.length, locale)]}>{label}</TextMorph>;
  const visible = large && !expanded ? calls.slice(0, 3) : calls;

  function decide(allow = false, input?: unknown, records = pending) {
    const request = allow ? { tool: first!.tool, caller: first!.caller?.name, sessionId: first!.caller ? first!.sessionId : undefined } : undefined;
    submit({ calls: records, label, suggestion: conflict, commit: confirmed => {
      root.current?.closest<HTMLElement>('.able-AgentDock')?.focus({ preventScroll: true });
      if (onDecide) onDecide(Object.fromEntries(ids.map(id => [id, { decision: 'approve', input, grant: request, confirmed }])));
      else void approve(ids, { confirmed, grant: request, useSuggestion: conflict });
    } });
  }
  function reject(revise = false) {
    const why = revise ? m.revision : reason.trim() || undefined;
    root.current?.closest<HTMLElement>('.able-AgentDock')?.focus({ preventScroll: true });
    if (onDecide) onDecide(Object.fromEntries(ids.map(id => [id, { decision: 'deny', reason: why }])));
    else if (preview) ids.forEach(dismiss);
    else if (completed && first) {
      // Only a pending turn can carry the revision back in its tool result.
      // Never redirect another run that started while the review was open.
      if (revise && active(store.getSnapshot().status)) return;
      dismiss(first.id);
      if (revise) void store.send(describe(store, first) + ' · ' + m.revision);
    } else deny(ids, why);
  }
  async function reveal(c: Call) {
    const id = target(c);
    if (!id) return;
    const result = await show(id);
    if (result.status !== 'shown' && !root.current) store.open(c.id);
    setResults(prev => new Map(prev).set(c.id, result));
  }
  function changeRow(c: Call) {
    const next = [...visible.slice(visible.indexOf(c) + 1), ...visible].find(item => item !== c && waiting(item));
    const row = Array.from(root.current?.querySelectorAll<HTMLElement>('[data-agent-row]') ?? [])
      .find(el => el.dataset.agentRow === next?.id);
    (row ?? root.current?.querySelector('h3'))?.focus();
    if (onDecide) onDecide({ [c.id]: { decision: 'deny' } });
    else if (c.skipped) restore(c.id);
    else if (c.executes === 'remote') deny(c.id);
    else skip(c.id);
  }
  const rows = <List aria-label={title} className="able-AgentCallGroup-rows" data-virtual={large && expanded || undefined}
    onAction={key => { const c = calls.find(c => c.id === key); if (c) void reveal(c); }}>
    {visible.map(c => {
      const id = target(c);
      const result = results.get(c.id);
      const clear = () => { if (store.getSnapshot().located === id) locate(); };
      const text = describe(store, c);
      const editable = c.status === 'awaiting' || c.skipped;
      const progress = c.status === 'running' ? m.running : c.status === 'done' ? m.done : m.skipped;
      return <GridListItem key={c.id} id={c.id} textValue={text} className="able-ListItem able-AgentCallGroup-row"
        data-agent-row={c.id} data-located={!!id && located === id || undefined} data-skipped={c.skipped || undefined} onFocus={() => locate(id)} onBlur={clear}
        onHoverStart={() => locate(id)} onHoverEnd={clear}>
        <div className="able-AgentCallGroup-item">
          {(!single || !c.changes.length) && <strong>{text}</strong>} <Source call={c} strings={strings} />
          <Diffs call={c} />
          {!c.changes.length && <Parameters input={c.input} />}
          {c.status === 'conflict' && c.changes.map(ch => c.current?.[ch.target] && <Text key={ch.id} tone="warning" role="callout">
            {m.changed(formatAgentValue(c.current[ch.target]!, locale), formatAgentValue(ch.before, locale))}
          </Text>)}
          {c.risk === 'consequential' && <div>{store.consequence(c.id)}</div>}
          {result && result.status !== 'shown' && <div>{result.reason}
            {result.status === 'hidden' && <Button size="small" variant="link"
              onPress={() => { result.unhide(); void reveal(c); }}>{m.unhide}</Button>}</div>}
          {!waiting(c) && !c.skipped && c.error}
        </div>
        {!single && <Button size="small" variant="ghost" isDisabled={busy || !editable} onPress={() => changeRow(c)}>
          <TextMorph reserve={[m.skip, m.restore, m.running, m.done, m.skipped]}>
            {editable ? c.skipped ? m.restore : m.skip : progress}
          </TextMorph>
        </Button>}
      </GridListItem>;
    })}
  </List>;
  return <div {...rest} role="group" aria-labelledby={uid} data-agent-call={first.id} data-single={single && !!first.changes.length || undefined} className={cx('able-AgentCallGroup', className)}>
    <Stack gap="sm" ref={root} onKeyDownCapture={tabWithinRow}>
      <RequestHeading id={uid}>{title}</RequestHeading>
      {large && expanded ? <Virtualizer layout={layout} layoutOptions={{ estimatedRowHeight: 72 }}>{rows}</Virtualizer> : rows}
      {large && !expanded && <Button size="small" variant="link" onPress={() => setExpanded(true)}>{m.showAll(calls.length, locale)}</Button>}
      {edit && tool ? <ParametersForm schema={tool.input} input={edit.input} label={m.save} disabled={allowed !== true}
        preview={v => previewInput(first.id, v)} save={v => decide(false, v)}
        cancel={async () => { await previewInput(first.id, edit.input); setEdit(undefined); }} /> : <>
        {first.caller && !preview && <TextField className="able-AgentCallGroup-reason" size="small" label={m.reason} value={reason} onChange={setReason} />}
        <Inline className="able-AgentDock-actions">
          {manual ? <Button variant="outline" isDisabled={!!first.error || first.inReview}
            onPress={async () => { await store.pane?.beforeShow?.(); handoff(first.id); }}>
            {first.inReview ? m.review : m.open(tool?.title ?? first.tool)}</Button> :
            grant ? <SplitButton size="small" label={action} menuLabel={m.more} variant="solid" tone="accent"
              isDisabled={allowed !== true || busy} onPress={() => decide()} onAction={key => decide(key === 'allow')}>
              <MenuItem id="once">{m.approveOnce}</MenuItem><MenuItem id="allow">{m.allow(tool.title, first.caller?.name)}</MenuItem>
            </SplitButton> : <Button size="small" variant="solid" tone="accent" isDisabled={allowed !== true || busy}
              onPress={() => decide()}>{action}</Button>}
          {single && !preview && !manual && !conflict && first.executes === 'app' && tool &&
            (tool.edit || tool.input.type !== 'object' || Object.keys(tool.input.properties ?? {}).length > 0) &&
            <Button size="small" variant="outline" onPress={async () => {
              if (!tool.edit) return setEdit(first);
              const input = await tool.edit(first.input);
              if (input === undefined || store.call(first.id) !== first || !await previewInput(first.id, input)) return;
              const updated = store.call(first.id);
              if (updated) decide(false, input, [updated]);
            }}>{m.edit}</Button>}
          <Button size="small" variant="ghost" isDisabled={busy || first.inReview} onPress={() => reject()}>
            {conflict ? m.keep : preview || manual ? m.dismiss : single ? m.deny : m.denyAll}</Button>
          {conflict && <Button size="small" variant="ghost" isDisabled={completed && active(status)} onPress={() => reject(true)}>{m.revise}</Button>}
        </Inline>
      </>}
      {manual ? first.error : allowed !== true && !busy && <Text role="callout">{allowed}</Text>}
    </Stack>{dialog}
  </div>;
}
