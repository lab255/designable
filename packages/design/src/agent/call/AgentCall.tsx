'use client';

import { useState, type ComponentPropsWithRef } from 'react';
import { Button, cx, Disclosure, Icon, Inline, Spinner, Text, useMessages, type Strings } from '../../react';
import { useAgent } from '../core/AgentProvider';
import type { AgentCallRecord as Call, AskUserInput, PresentOptionsInput } from '../core/types';
import { AgentDiff } from '../diff/AgentDiff';
import { Parameters, raw, Source } from './Evidence';
import { describe, elsewhere } from './requests';
import { useDecision } from './useDecision';

export interface AgentCallProps extends ComponentPropsWithRef<'div'> {
  call: Call;
  density?: 'line' | 'full';
  strings?: Strings<'agentCall'>;
}

export function Diffs({ call }: { call: Call }) {
  return call.changes.map(({ id, before, after, label }) =>
    before.value === after.value && before.unit === after.unit ? null :
    <div key={id}>{call.changes.length > 1 && <span className="able-AgentCall-label">{label} </span>}<AgentDiff before={before} after={after}
      applied={call.status === 'done' && !call.previewOnly} /></div>);
}

export function Undo({ calls, all, strings }: { calls: readonly Call[]; all?: boolean; strings?: Strings<'agentCall'> }) {
  const { store, undo, canUndo } = useAgent();
  const { dialog, submit } = useDecision(strings);
  const m = useMessages('agentCall', strings);
  const writes = calls.filter(c => c.executes === 'app' && c.effect === 'write' && store.tool(c.tool)?.undo);
  if (!writes.length || store.options.purpose === 'machine') return null;
  const records = writes.filter(c => c.status === 'done' && !c.undone && !c.previewOnly);
  const eligible = records.filter(c => canUndo(c.id) === true);
  const label = all ? m.undoAll : m.undo;
  const ids = eligible.map(c => c.id);
  const reason = !records.length || canUndo(records.map(c => c.id));
  return <>
    <Button size="small" variant="link" className="able-AgentCall-undo" isDisabled={!eligible.length}
      data-reserved={!eligible.length || undefined} onPress={e => {
      const line = e.target.closest<HTMLElement>('[data-agent-outcome]');
      submit({ calls: eligible, label, undo: true, commit: confirmed => {
        line?.focus({ preventScroll: true });
        void undo(ids, { confirmed });
      } });
    }}>{label}</Button>
    {reason !== true && <Text className="able-AgentCall-reason" role="footnote">{reason}</Text>}{dialog}
  </>;
}

/** A tool's progress and result. Expand the line to inspect the exact parameters, changes and response. */
export function AgentCall({ call: c, density = 'line', strings, className, ...rest }: AgentCallProps) {
  const { store, name, approve, canApprove } = useAgent();
  const m = useMessages('agentCall', strings);
  const machine = useMessages('agentMachine');
  const preview = useMessages('agentPreview');
  const { submit, dialog } = useDecision(strings);
  const busy = c.status === 'forming' || c.status === 'running' && !c.inReview;
  const title = describe(store, c);
  const done = c.status === 'done';
  const label = () => {
    if (c.inReview) return m.review;
    if (busy) return title + '…';
    if (elsewhere(c)) return typeof c.output === 'string' && c.output ? m.elsewhere + ' · ' + c.output : m.elsewhere;
    if (c.undone) return m.undone;
    if (c.outOfDate) return machine.stale;
    if (c.status === 'expired') return m.expired(c.caller?.name ?? name);
    if (c.status === 'denied' && c.denial === store.strings.dismissed) return machine.dismissed;
    if (c.status === 'denied') return c.skipped || !c.denial || c.denial === store.strings.denied ||
      c.denial === store.strings.skipped ? m.skipped : m.denied(c.denial);
    if (c.status === 'cancelled') return m.notRun;
    if (c.previewOnly) return m.preview;
    if (!done) return c.status === 'conflict' ? m.conflict : c.status === 'failed' ? m.failed : m.proposed;
    if (c.executes === 'app' && c.risk === 'physical') return machine.applied;
    if (c.executes === 'app' && c.tool === 'present_options' && c.input) {
      const option = (c.input as PresentOptionsInput).options.find(o => o.id === c.optionId);
      return option && (c.output as { optionId?: string })?.optionId ? preview.applied(option.label) : preview.dismissed;
    }
    if (c.executes === 'app' && c.tool === 'ask_user' && c.input) {
      const choice = (v: unknown) => (c.input as AskUserInput).options?.find(o => o.id === v)?.label ?? raw(v);
      return Array.isArray(c.output) ? c.output.map(choice).join(', ') : choice(c.output);
    }
    if (typeof c.output === 'string' && c.output) return c.output;
    return m.done;
  };
  const result = label();
  const retry = c.status === 'failed' && c.executes === 'app' && c.tool !== 'present_options' && canApprove(c.id) === true;
  const full = density === 'full';
  const compact = !full && c.executes === 'app' && c.effect === 'write' && (busy || done || c.status === 'conflict');
  const prefix = !busy && (elsewhere(c) || !done || typeof c.output !== 'string' || c.tool === 'ask_user' || c.risk === 'physical');
  const separator = <span className="able-AgentCall-separator"> · </span>;
  const caption = <>
    {c.caller?.name && <>{c.caller.name}{separator}</>}
    {prefix && <>{title}{separator}</>}
    <span data-result={!busy || undefined}>{result}</span>
  </>;
  const summary = <><CallSymbol busy={busy} call={c} label={result ?? title} />
    <span className={compact ? 'able-AgentCall-caption' : undefined}>
      {caption}{c.source.kind !== 'app' && <>{separator}<Source call={c} strings={strings} /></>}
    </span></>;
  return <div {...rest} data-agent-outcome={c.id} tabIndex={-1} data-state={c.status} data-full={full || undefined}
    className={cx('able-AgentCall', className)}>
    {full && <><span className="able-AgentCall-title">{summary}</span><Diffs call={c} /></>}
    <div className="able-AgentCall-line">
      <Disclosure title={full ? m.details : <span className="able-AgentCall-title">{summary}<span className="able-visually-hidden"> {m.details}</span></span>}>
        {c.status === 'conflict' && c.error && <div>{c.error}</div>}
        {!full && <Diffs call={c} />}
        <Text className="able-AgentCall-tool" role="footnote" mono>{c.tool}</Text>
        <div>{m.parameters}<Parameters input={c.input ?? c.partial} /></div>
        {c.output !== undefined && <div>{m.result}<pre>{raw(c.output)}</pre></div>}
      </Disclosure>
      <Undo calls={[c]} strings={strings} />
    </div>
    {c.error && c.status !== 'expired' && c.status !== 'conflict' && <Inline><span>{c.error}</span>{retry && <Button size="small" variant="outline"
      onPress={() => submit({ calls: [c], label: m.retry, commit: confirmed => void approve(c.id, { confirmed }) })}>{m.retry}</Button>}</Inline>}
    {dialog}
  </div>;
}

function CallSymbol({ busy, call, label }: { busy: boolean; call: Call; label: string }) {
  const [spinning, setSpinning] = useState(busy);
  if (busy && !spinning) setSpinning(true);
  return <span className="able-AgentCall-symbol" aria-hidden>
    {spinning && <span data-leaving={!busy || undefined} onAnimationEnd={event => {
      if (event.target === event.currentTarget && !busy) setSpinning(false);
    }}><Spinner aria-label={label} /></span>}
    {!busy && <span data-arriving={spinning || undefined}><CallIcon call={call} /></span>}
  </span>;
}

function CallIcon({ call: c }: { call: Call }) {
  if (elsewhere(c)) return <Icon size="small" name="check" />;
  if (c.status === 'denied' || c.status === 'cancelled') return <span aria-hidden>–</span>;
  return <Icon size="small" name={c.undone ? 'undo' : c.previewOnly ? 'eye' : c.status === 'done' ? 'check' :
    c.status === 'conflict' ? 'warning' : c.status === 'failed' ? 'danger' : c.status === 'expired' ? 'clock' : 'sparkle'} />;
}
