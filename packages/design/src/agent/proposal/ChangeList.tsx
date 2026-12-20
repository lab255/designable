'use client';

import type { ComponentPropsWithRef, KeyboardEvent, ReactNode } from 'react';
import { GridListItem, Text, useLocale } from 'react-aria-components';
import { List } from '../../react/list/List';
import { useKit } from '../../react/provider/DesignProvider';
import { Button } from '../../react/button/Button';
import { Checkbox } from '../../react/checkbox/Checkbox';
import { Icon, type IconName } from '../../react/icon/Icon';
import { Inline } from '../../react/layout/Layout';
import { useMessages } from '../../react/messages/Messages';
import type { Strings } from '../../react/messages/catalogue';
import { cx } from '../../react/shared';
import { Spinner } from '../../react/spinner/Spinner';
import { useAgent } from '../core/AgentProvider';
import { scopeOf } from '../core/registry';
import { isPendingChange } from '../core/store';
import type { ChangeRecord, ChangeStatus, RevealResult } from '../core/types';
import { AgentDiff, formatAgentValue } from '../diff/AgentDiff';

export interface ChangeListProps extends ComponentPropsWithRef<'div'> {
  records: readonly ChangeRecord[];
  selectedIds: ReadonlySet<string>;
  onSelectionChange(ids: Set<string>): void;
  onReject(record: ChangeRecord): void;
  onAccept(record: ChangeRecord): void;
  /** Offer single-item Undo when the proposal cannot be undone together. */
  onUndo?(record: ChangeRecord): void;
  onShow?(record: ChangeRecord): void;
  onBeforeEdit?(): void;
  onEdit?(record: ChangeRecord): void;
  onOpenAction?(record: ChangeRecord): void;
  revealResults?: ReadonlyMap<string, RevealResult>;
  renderFeedback?(record: ChangeRecord): ReactNode;
  groupBy?(record: ChangeRecord): string;
  isDisabled?: boolean;
  strings?: Strings<'agentProposal'>;
}

const glyph: Record<ChangeStatus, IconName> = {
  suggested: 'sparkle', accepted: 'check', applying: 'clock', applied: 'check',
  failed: 'danger', conflict: 'warning', stale: 'clock', rejected: 'close', undone: 'undo',
};

// GridList roves between rows. Also let Tab visit the current row’s actions.
function tabWithinRow(e: KeyboardEvent<HTMLDivElement>) {
  if (e.key !== 'Tab' || !(e.target instanceof HTMLElement)) return;
  const row = e.target.closest<HTMLElement>('[data-agent-change]');
  if (!row) return;
  const stops = [row, ...row.querySelectorAll<HTMLElement>('button:not(:disabled)')];
  const index = stops.indexOf(e.target);
  const next = stops[index + (e.shiftKey ? -1 : 1)];
  if (index < 0 || !next) return;
  e.stopPropagation();
  e.preventDefault();
  next.focus();
}

/** Select changes with Space or Shift+arrows. Enter reveals a target. Tab visits that row’s actions. */
export function ChangeList({
  records, selectedIds, onSelectionChange, onAccept, onReject, onUndo, onShow, onBeforeEdit, onEdit, onOpenAction,
  revealResults, renderFeedback, groupBy, isDisabled, strings, className, ...rest
}: ChangeListProps) {
  const { locate, store, offline, show, edit, revise, canAccept, canUndo, requiresConfirmation } = useAgent();
  const { locale } = useLocale();
  const m = useMessages('agentProposal', strings);
  const t = useMessages('agentTarget');
  const activity = useMessages('agentActivity');
  // The selection can span groups and rows outside the current sheet filter.
  const batch = selectedIds.size > 1 ? canAccept([...selectedIds]) : true;

  const groups = new Map<string, ChangeRecord[]>();
  for (const r of records) {
    const key = groupBy?.(r) ?? '';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(r);
  }
  const disabled = !!(offline || store.options.policy?.blocked || isDisabled);
  const { purpose } = useKit();
  const reveal = (r: ChangeRecord) => onShow ? onShow(r) : void show(r.change.target);
  const clear = (target: string) => {
    if (store.getSnapshot().located === target) locate();
  };

  return <div className={cx('able-AgentChangeList', className)} onKeyDownCapture={e => {
    if (e.key === 'Enter' && e.target instanceof HTMLElement && e.target.hasAttribute('data-agent-change')) {
      const row = records.find(r => r.change.id === (e.target as HTMLElement).dataset.agentChange);
      if (row) {
        e.preventDefault();
        e.stopPropagation();
        reveal(row);
      }
    } else tabWithinRow(e);
  }} {...rest}>
    {batch !== true && <div role="status">{batch}</div>}
    {!records.length && <div role="status">{m.noMatches}</div>}
    {Array.from(groups, ([group, rows]) => {
      const availability = new Map(rows.map(r => [r, canAccept(r.change.id, { useSuggestion: r.status === 'conflict' })]));
      const hasCheckbox = (r: ChangeRecord) => r.status !== 'conflict' &&
        (availability.get(r) === true || availability.get(r) === store.strings.editing);
      const eligible = rows.filter(r => r.status !== 'conflict' && availability.get(r) === true).map(r => r.change.id);
      const selected = eligible.filter(id => selectedIds.has(id));
      const checked = rows.filter(hasCheckbox).map(r => r.change.id).filter(id => selectedIds.has(id));
      function select(ids: Iterable<string>) {
        const next = new Set(selectedIds);
        eligible.forEach(id => next.delete(id));
        for (const id of ids) if (eligible.includes(id)) next.add(id);
        onSelectionChange(next);
      }
      return <div key={group}>
        {groupBy && (eligible.length ? <Checkbox isSelected={selected.length === eligible.length}
          isIndeterminate={!!selected.length && selected.length < eligible.length} isDisabled={isDisabled}
          onChange={checked => select(checked ? eligible : [])}>{m.select(group, eligible.length, locale)}</Checkbox> : group)}
        <List className="able-AgentChangeList-grid" aria-label={rows.some(hasCheckbox) ? m.changes : m.details}
          selectionMode={rows.some(hasCheckbox) ? 'multiple' : 'none'} selectedKeys={checked}
          disabledKeys={rows.filter(r => isDisabled || !eligible.includes(r.change.id)).map(r => r.change.id)}
          disabledBehavior="selection" escapeKeyBehavior="none"
          onSelectionChange={keys => select(keys === 'all' ? eligible : Array.from(keys, String))}>
          {rows.map(r => {
            const { change: c, status } = r;
            const outcome = revealResults?.get(c.id);
            const conflict = status === 'conflict';
            const allowed = availability.get(r);
            const reason = r.supersededBy !== undefined ? r.error ?? store.strings.superseded :
              !disabled && isPendingChange(r) && allowed !== true && r.risk !== 'irreversible' ? allowed : undefined;
            const state = r.resolution ? m.completed : r.edited && status === 'applied' ? m.edited : m[status];
            const applied = r.appliedAt != null;
            const name = [c.label, applied ? t.was : t.current, formatAgentValue(c.before, locale),
              applied ? t.now : t.suggestedValue, formatAgentValue(c.after, locale)].join(' ');
            const moved = conflict && r.current && m.current(formatAgentValue(r.current, locale), formatAgentValue(c.before, locale));
            const detail = moved || r.error || (reason !== store.strings.editing && reason);
            return <GridListItem key={c.id} id={c.id} textValue={c.label} aria-label={name}
              data-agent-change={c.id} data-state={status} className="able-ListItem able-AgentChangeList-row"
              onHoverStart={() => locate(c.target)} onHoverEnd={() => clear(c.target)}
              onFocus={() => locate(c.target)} onBlur={() => clear(c.target)}>
              {hasCheckbox(r) ? <Checkbox slot="selection" /> :
                <span className="able-AgentChangeList-mark" aria-hidden><Icon name={glyph[status]} /></span>}
              <div className="able-AgentChangeList-detail">
                <Inline justify="between" gap="xs">
                  <span className="able-AgentChangeList-label">{c.label}</span>
                  <span className="able-AgentChangeList-state">
                    {status === 'applying' ? <Spinner aria-label={state} /> : hasCheckbox(r) && <Icon name={glyph[status]} size="small" />}
                    {state}
                  </span>
                </Inline>
                <AgentDiff before={c.before} after={c.after} applied={applied} />
                {c.reason && <div>{c.reason}</div>}
                <div>
                  <Text slot="description" className="able-visually-hidden">{[state, moved || r.error || reason,
                    outcome && outcome.status !== 'shown' && outcome.reason].filter(Boolean).join(' ')}</Text>
                  {detail && <div>{detail}</div>}
                  {outcome && outcome.status !== 'shown' && <div role="status">{outcome.reason}</div>}
                </div>
                <Inline gap="sm">
                  <Button size="small" variant="ghost" iconStart={<Icon name="locate" size="small" />}
                    onPress={() => reveal(r)}>{m.show}</Button>
                  {outcome?.status === 'hidden' && <Button size="small" variant="outline"
                    onPress={() => { outcome.unhide(); reveal(r); }}>{t.unhide}</Button>}
                  {onUndo && canUndo(c.id) === true && <Button size="small" variant="ghost" isDisabled={isDisabled}
                    onPress={() => onUndo(r)}>{activity.undo}</Button>}
                  {isPendingChange(r) && <>
                    {allowed === true && (conflict || status === 'failed' || (batch !== true && selectedIds.has(c.id))) &&
                      <Button size="small" variant="outline" isDisabled={disabled}
                        onPress={() => onAccept(r)}>{conflict ? t.use : status === 'failed' ? t.retry : t.accept}</Button>}
                    {conflict && store.options.adapter?.onRevise && <Button size="small" variant="ghost"
                      isDisabled={disabled} onPress={() => revise(c.id)}>{t.revise}</Button>}
                    {hasCheckbox(r) && (onEdit || (!requiresConfirmation(c.id) && store.scopes.get(scopeOf(c.target))?.edit)) &&
                      <Button size="small" variant="ghost" isDisabled={disabled || allowed !== true}
                        onPress={async () => {
                          onBeforeEdit?.();
                          if (onEdit) onEdit(r);
                          else {
                            await store.pane?.beforeShow?.();
                            edit(c.id);
                          }
                        }}>{t.edit}</Button>}
                    {r.risk === 'irreversible' && purpose === 'product' && <Button size="small" variant="outline" isDisabled={disabled}
                      onPress={() => onOpenAction ? onOpenAction(r) : reveal(r)}>{m.open(c.label)}</Button>}
                    <Button size="small" variant="ghost" isDisabled={isDisabled}
                      onPress={() => onReject(r)}>{conflict ? t.keep : t.reject}</Button>
                  </>}
                </Inline>
                {status === 'rejected' && renderFeedback?.(r)}
              </div>
            </GridListItem>;
          })}
        </List>
      </div>;
    })}
  </div>;
}
