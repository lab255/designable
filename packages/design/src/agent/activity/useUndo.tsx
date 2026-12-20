'use client';

import { useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { AlertDialog } from '../../react/alert-dialog/AlertDialog';
import { useMessages } from '../../react/messages/Messages';
import type { Strings } from '../../react/messages/catalogue';
import { useAgent } from '../core/AgentProvider';
import type { ChangeRecord } from '../core/types';
import { AgentDiff } from '../diff/AgentDiff';
import { consequences } from '../proposal/decisions';

/** Confirm the exact set originally presented, including for a grouped Undo. */
export function useUndo(focus: RefObject<HTMLElement | null>, strings?: Strings<'agentActivity'>, wording?: string) {
  const { store, undo, canUndo, requiresConfirmation, consequence } = useAgent();
  const m = useMessages('agentActivity', strings);
  const review = useMessages('agentProposal');
  const [batch, setBatch] = useState<ChangeRecord[]>();
  const available = (records: ChangeRecord[]) => {
    const allowed = canUndo(records.map(r => r.change.id));
    if (allowed !== true) return allowed;
    return records.every(r => store.getSnapshot().changes.get(r.change.id) === r) || store.strings.changed;
  };
  const dialogEligibility = batch && available(batch);

  function revert(records: ChangeRecord[], confirmed = false) {
    if (available(records) !== true) return;
    if (!confirmed && records.some(r => requiresConfirmation(r.change.id))) {
      setBatch(records);
      return;
    }
    if (batch) flushSync(() => setBatch(undefined));
    focus.current?.focus({ preventScroll: true });
    void undo(records.map(r => r.change.id), { confirmed });
  }

  const dialog = batch && <AlertDialog isOpen onOpenChange={open => { if (!open) setBatch(undefined); }}
    title={m.confirmUndo} description={review.confirmDetail(wording || consequences(batch, consequence) || review.consequential,
      batch.map(r => r.change.label).join(', '))}
    actions={[{ role: 'cancel', label: review.cancel }, {
      role: 'default', label: batch.length > 1 ? m.undoAll : m.undo, isDisabled: dialogEligibility !== true,
      onPress: () => revert(batch, true),
    }]}>
    {typeof dialogEligibility === 'string' && <div role="status">{dialogEligibility}</div>}
    {batch.map(({ change: c }) => <div key={c.id}>{batch.length > 1 && c.label} <AgentDiff before={c.after} after={c.before} /></div>)}
  </AlertDialog>;
  return { revert, dialog };
}
