'use client';

import { useEffect, useId, useRef, useState, type ComponentPropsWithRef, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { useLocale } from 'react-aria-components';
import { AlertDialog } from '../../react/alert-dialog/AlertDialog';
import { Badge } from '../../react/badge/Badge';
import { Button } from '../../react/button/Button';
import { Disclosure } from '../../react/disclosure/Disclosure';
import { Icon } from '../../react/icon/Icon';
import { Inline } from '../../react/layout/Layout';
import { ListBoxItem } from '../../react/listbox/ListBox';
import { useLiveRegion } from '../../react/live-region/useLiveRegion';
import type { Strings } from '../../react/messages/catalogue';
import { useMessages } from '../../react/messages/Messages';
import { useKit } from '../../react/provider/DesignProvider';
import { Select } from '../../react/select/Select';
import { cx } from '../../react/shared';
import { Sheet } from '../../react/sheet/Sheet';
import { Surface } from '../../react/surface/Surface';
import { Text } from '../../react/text/Text';
import { useUndo } from '../activity/useUndo';
import { useAgent } from '../core/AgentProvider';
import { scopeOf } from '../core/registry';
import { isPendingChange } from '../core/store';
import type { AgentChange, AgentProposal, AgentValue, ChangeRecord, ChangeStatus, RevealResult } from '../core/types';
import { AgentDiff } from '../diff/AgentDiff';
import { ChangeList } from './ChangeList';
import { consequences, decisions, type AgentDecisions } from './decisions';

export type { AgentDecisions };

export interface ProposalCardProps extends ComponentPropsWithRef<'div'> {
  /** A proposal registered with the surrounding AgentProvider. */
  proposal: AgentProposal;
  /** Replace the store decision handler. Unselected changes are omitted. */
  onDecide?(decisions: AgentDecisions, confirmed: boolean, edited?: AgentValue): void;
  /** Open the target editor and return the draft, or undefined on cancel. Use this for
   * consequential edits. Release the editing claim before resolving the draft. */
  onEdit?(change: AgentChange): Promise<AgentValue | undefined>;
  /** Require an extra confirmation. Consequential actions always require one. */
  confirm?: 'auto' | 'dialog';
  /** Name the consequence in the badge and confirmation dialog. */
  consequence?: string;
  /** Open the app’s own irreversible flow. Defaults to showing the target.
   * After completing that flow, call resolve(change.id, 'done-by-person') in the host. */
  onOpenAction?(change: AgentChange): void;
  /** Group large reviews by a readable object name. Defaults to the target scope. */
  groupBy?(change: AgentChange): string;
  renderFeedback?(record: ChangeRecord): ReactNode;
  strings?: Strings<'agentProposal'>;
}

/** Review a finding, select changes and apply them together. Large reviews open in a sheet.
 * Use MachineProposal for a handoff to a guarded operator control. */
export function ProposalCard(props: ProposalCardProps) {
  return <Review key={props.proposal.id} {...props} />;
}

function Review({ proposal, onDecide, onEdit, confirm = 'auto', consequence, onOpenAction, groupBy, renderFeedback,
  strings, className, ...props }: ProposalCardProps) {
  const { store, proposals, changes, offline, decide, accept, canAccept, canUndo, requiresConfirmation, show } = useAgent();
  const { locale } = useLocale();
  const { purpose } = useKit();
  const machine = purpose === 'machine';
  const m = useMessages('agentProposal', strings);
  const core = useMessages('agentCore');
  const activity = useMessages('agentActivity');
  const title = useId();
  const finding = useRef<HTMLHeadingElement>(null);
  const { revert, dialog: undoDialog } = useUndo(finding, undefined, consequence);
  const list = useRef<HTMLDivElement>(null);
  const review = useRef<HTMLButtonElement>(null);
  const [selected, setSelected] = useState<Set<string>>();
  const [sheet, setSheet] = useState(false);
  const [filter, setFilter] = useState('all');
  const [dialog, setDialog] = useState<{ batch: ChangeRecord[]; edited?: AgentValue }>();
  const [results, setResults] = useState(new Map<string, RevealResult>());
  const [live, announce] = useLiveRegion();

  // Use only the app-classified records, including the highest rung of a mixed batch.
  const registered = proposals.find(p => p.id === proposal.id);
  const records = registered?.changes.map(c => changes.get(c.id)!) ?? [];
  const large = records.length > 8;
  const pending = records.filter(isPendingChange);
  const writing = records.filter(r => r.status === 'applying' || r.status === 'accepted');
  const busy = writing.length > 0;
  const blocked = offline ? core.offline : store.options.policy?.blocked;
  const risk = registered?.risk;
  // Keep the selection in place when moving focus between a target and its card.
  const availability = new Map(pending.map(r => [r, canAccept(r.change.id)]));
  const eligible = pending.filter(r => availability.get(r) === true || availability.get(r) === store.strings.editing);
  const chosen = eligible.filter(r => !selected || selected.has(r.change.id));
  const reversible = records.filter(r => canUndo(r.change.id) === true);
  const accepts = (batch: ChangeRecord[]) => canAccept(batch.map(r => r.change.id), {
    useSuggestion: batch.length === 1 && batch[0]?.status === 'conflict',
  });
  const dialogEligibility = dialog && accepts(dialog.batch);
  const canApplySelection = chosen.length > 0 && accepts(chosen) === true;
  const undoBatch = reversible.length ? canUndo(reversible.map(r => r.change.id)) : undefined;
  const needsDialog = (r: ChangeRecord) => requiresConfirmation(r.change.id);
  const wording = (batch: ChangeRecord[]) => consequence || consequences(batch, store.consequence);
  const count = (state: ChangeStatus) => records.filter(r => r.status === state).length;
  const applied = count('applied');
  const outcome = m.outcome(applied, count('rejected'), count('undone'), locale);
  const lastApplied = useRef(applied);
  useEffect(() => {
    if (applied > lastApplied.current) announce(outcome);
    lastApplied.current = applied;
  }, [announce, applied, outcome]);

  if (!registered) return null;

  function focusNext(batch: ChangeRecord[]) {
    const rows = Array.from(list.current?.querySelectorAll<HTMLElement>('[data-agent-change]') ?? []);
    const after = rows.findIndex(row => row.dataset.agentChange === batch.at(-1)?.change.id) + 1;
    const next = [...rows.slice(after), ...rows.slice(0, after)].find(row =>
      pending.some(r => r.change.id === row.dataset.agentChange && !batch.includes(r)));
    if (sheet && !next && list.current) flushSync(() => setSheet(false));
    (next ?? finding.current)?.focus();
  }

  function submit(batch: ChangeRecord[], action: 'accept' | 'reject', confirmed = false, edited?: AgentValue) {
    if (!batch.length || busy || batch.some(r => store.getSnapshot().changes.get(r.change.id) !== r)) return;
    if (action === 'accept') {
      if (accepts(batch) !== true) return;
      if (!confirmed && (confirm === 'dialog' || batch.some(needsDialog))) {
        setSheet(false);
        setDialog({ batch, edited });
        return;
      }
    }
    const map = decisions(batch, action);
    if (dialog) flushSync(() => setDialog(undefined));
    focusNext(batch);
    if (onDecide) {
      if (edited) onDecide(map, confirmed, edited);
      else onDecide(map, confirmed);
    } else if (edited) void accept(batch[0]!.change.id, { confirmed, edited });
    else if (action === 'accept' && batch[0]?.status === 'conflict') {
      void accept(batch[0].change.id, { confirmed, useSuggestion: true });
    } else void decide(map, confirmed);
  }

  async function reveal(r: ChangeRecord) {
    if (sheet) flushSync(() => setSheet(false));
    const result = await show(r.change.target);
    setResults(prev => new Map(prev).set(r.change.id, result));
    if (large && result.status !== 'shown') setSheet(true);
  }

  // Keep the disabled button and count visible during a temporary connection loss.
  const unavailable = blocked && risk !== 'irreversible' && !machine
    ? pending.filter(r => !selected || selected.has(r.change.id)).length : 0;
  const buttons = <>
    {(!!eligible.length || !!unavailable || busy) &&
      <Button size="small" variant="solid" tone="accent" isDisabled={!busy && !canApplySelection}
        isPending={busy} pendingLabel={m.busy(writing.length || chosen.length, locale)}
        onPress={() => submit(chosen, 'accept')}>{m.accept(chosen.length || writing.length || unavailable, locale)}</Button>}
    {records.length > 1 && !!pending.length && <Button size="small" variant="ghost" isDisabled={busy}
      onPress={() => submit(pending, 'reject')}>{m.rejectAll}</Button>}
  </>;
  const visible = !large || filter === 'all' ? records : records.filter(r => r.status === filter);
  const rows = <ChangeList ref={list} records={visible} strings={strings} selectedIds={new Set(chosen.map(r => r.change.id))}
    onSelectionChange={setSelected} isDisabled={busy} onAccept={r => submit([r], 'accept')}
    onUndo={typeof undoBatch === 'string' ? r => {
      if (sheet) flushSync(() => setSheet(false));
      revert([r]);
    } : undefined}
    onReject={r => submit([r], 'reject')} onShow={reveal} revealResults={results} renderFeedback={renderFeedback}
    onBeforeEdit={() => { if (sheet) flushSync(() => setSheet(false)); }}
    onEdit={onEdit && (async r => {
      let edited: AgentValue | undefined;
      try {
        edited = await onEdit(r.change);
      } catch {
        announce(core.failed);
        return;
      }
      if (!edited) return;
      finding.current?.focus();
      const allowed = canAccept(r.change.id);
      if (allowed !== true) announce(allowed);
      else submit([r], 'accept', false, { ...edited });
    })}
    onOpenAction={onOpenAction && (async r => {
      if (sheet) flushSync(() => setSheet(false));
      await store.pane?.beforeShow?.();
      onOpenAction(r.change);
    })}
    groupBy={large ? r => groupBy?.(r.change) ?? scopeOf(r.change.target) : undefined} />;
  const summary = <>
    {outcome && <Text role="callout" tone="secondary" numeric>{outcome}</Text>}
    {typeof undoBatch === 'string' && <Text role="callout" tone="secondary">{undoBatch}</Text>}
    {undoBatch === true && <Button variant="ghost" size="small" iconStart={<Icon name="undo" size="small" />}
      isDisabled={busy} onPress={() => revert(reversible)}>{reversible.length > 1 ? activity.undoAll : activity.undo}</Button>}
  </>;
  const badge = risk === 'irreversible' ? m.irreversible : records.some(needsDialog) ? wording(records) || m.consequential : null;
  const reviewTitle = m.review(records.length, locale);
  return <Surface {...props} variant="raised" padding="md" role="group" aria-labelledby={title}
    className={cx('able-AgentProposalCard', className)} data-agent-proposal={registered.id}>
    <h3 className="able-AgentProposalCard-title" ref={finding} tabIndex={0} id={title}>
      <Icon name="sparkle" />{registered.finding}
    </h3>
    {badge && <Inline><Badge>{badge}</Badge>
      {risk === 'irreversible' && !!pending.length && <Text role="callout">{m.finalStep}</Text>}
    </Inline>}
    {registered.reason && <Disclosure title={m.reason} defaultExpanded={machine} chevronPosition="start">
      {registered.reason}
    </Disclosure>}
    {blocked && <Text role="callout">{blocked}</Text>}
    {large ? <>
      <Button ref={review} variant="outline" onPress={() => { setFilter('all'); setSheet(true); }}
        aria-haspopup="dialog">{reviewTitle}</Button>
      {sheet && <Sheet isOpen title={reviewTitle} size="large" restoreFocus={() => null}
        onOpenChange={open => {
          if (!open) {
            flushSync(() => setSheet(false));
            review.current?.focus();
          }
        }}>
        <Select label={m.filter} value={filter} onChange={key => setFilter(String(key))}>
          <ListBoxItem id="all">{m.all}</ListBoxItem>
          {Array.from(new Set(records.map(r => r.status).concat(filter === 'all' ? [] : [filter as ChangeStatus])),
            state => <ListBoxItem key={state} id={state}>{m[state]}</ListBoxItem>)}
        </Select>
        {rows}
        <Inline>{buttons}</Inline>
      </Sheet>}
      {outcome && <Inline>{summary}</Inline>}
    </> : <>
      {rows}
      {/* One footer row: the outcome takes the place of the actions, so a decision does not move what follows. */}
      <div className="able-AgentProposalCard-footer" data-batch={records.length > 1 || undefined}>
        <Inline>{buttons}{summary}</Inline>
      </div>
    </>}
    {live}
    {undoDialog}
    {dialog && <AlertDialog isOpen restoreFocus={() => null} onOpenChange={open => {
      if (!open) { setDialog(undefined); (review.current ?? finding.current)?.focus(); }
    }} title={wording(dialog.batch) || m.confirm} description={m.confirmDetail(registered.finding, dialog.batch.map(r => r.change.label).join(', '))}
      actions={[{ role: 'cancel', label: m.cancel }, {
        role: 'default', label: m.accept(dialog.batch.length, locale),
        isDisabled: busy || dialogEligibility !== true || dialog.batch.some(r => changes.get(r.change.id) !== r),
        onPress: () => submit(dialog.batch, 'accept', true, dialog.edited),
      }]}>
      {typeof dialogEligibility === 'string' && <div role="status">{dialogEligibility}</div>}
      {dialog.batch.map(({ change: c, current }) => <div key={c.id}>{dialog.batch.length > 1 && c.label} <AgentDiff before={current ?? c.before} after={dialog.edited ?? c.after} /></div>)}
    </AlertDialog>}
  </Surface>;
}
