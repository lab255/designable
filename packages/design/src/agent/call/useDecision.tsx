'use client';

import { useState } from 'react';
import { flushSync } from 'react-dom';
import { AlertDialog, useMessages, type Strings } from '../../react';
import { useAgent } from '../core/AgentProvider';
import type { AgentCallRecord as Call } from '../core/types';
import { AgentDiff } from '../diff/AgentDiff';
import { Parameters, Source } from './Evidence';
import { describe } from './requests';

interface Decision {
  calls: readonly Call[];
  commit(confirmed: boolean): void;
  label: string;
  consequence?: string;
  optionId?: string;
  onRefuse?(reason: string): void;
  undo?: boolean;
  suggestion?: boolean;
}

/** Keep the reviewed records, including their inputs, fixed until Cancel or confirm. */
export function useDecision(strings?: Strings<'agentCall'>) {
  const { store, canUndo, canApprove, canApplyOption, requiresConfirmation, consequence, offline } = useAgent();
  const m = useMessages('agentCall', strings);
  const [batch, setBatch] = useState<Decision>();
  function available(d: Decision, confirmed = false) {
    if (offline) return store.strings.offline;
    if (!d.calls.every(c => store.call(c.id) === c)) return store.strings.changed;
    const ids = d.calls.map(c => c.id);
    if (d.undo) return canUndo(ids);
    if (d.optionId != null) {
      const check = canApplyOption(ids[0]!, d.optionId, { confirmed });
      // The consent requirement permits opening the dialog, never a write.
      if (!confirmed && d.consequence != null && check === store.strings.consequential) return true;
      return check;
    }
    return canApprove(ids, { useSuggestion: d.suggestion });
  }
  function submit(d: Decision) {
    const check = available(d);
    if (check !== true) return d.onRefuse?.(check);
    if (d.consequence != null || d.calls.some(c => requiresConfirmation(c.id))) setBatch(d);
    else d.commit(false);
  }
  function confirm() {
    if (!batch) return;
    const check = available(batch, true);
    if (check !== true) return batch.onRefuse?.(check);
    flushSync(() => setBatch(undefined));
    batch.commit(true);
  }
  const reason = batch && available(batch);
  const dialog = batch && <AlertDialog isOpen onOpenChange={v => { if (!v) setBatch(undefined); }}
    title={batch.undo ? m.confirmUndo : m.confirm}
    description={[...batch.calls.map(c => describe(store, c)), batch.consequence ??
      batch.calls.map(c => consequence(c.id)).filter(Boolean).join(' ')].filter(Boolean).join(' · ')}
    actions={[{ role: 'cancel', label: m.cancel }, { role: 'default', label: batch.label, isDisabled: reason !== true,
      onPress: confirm }]}>
    {typeof reason === 'string' && <div>{reason}</div>}
    {batch.calls.some(c => c.risk === 'irreversible') && <div>{m.irreversible}</div>}
    {batch.calls.map(c => c.executes === 'remote' && <div key={c.id}>
      {c.tool} · <Source call={c} strings={strings} />
      <Parameters input={c.input} />
    </div>)}
    {batch.calls.map(c => c.changes.map(ch => <div key={c.id + ch.id}>{ch.label}{' '}
      <AgentDiff before={batch.undo ? ch.after : ch.before} after={batch.undo ? ch.before : ch.after} /></div>))}
  </AlertDialog>;
  return { submit, dialog };
}
