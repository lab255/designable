'use client';

import { useRef, type ComponentPropsWithRef } from 'react';
import { Group, useLocale } from 'react-aria-components';
import { Button } from '../../react/button/Button';
import { Icon } from '../../react/icon/Icon';
import { Inline } from '../../react/layout/Layout';
import { useMessages } from '../../react/messages/Messages';
import type { Strings } from '../../react/messages/catalogue';
import { useKit } from '../../react/provider/DesignProvider';
import { cx } from '../../react/shared';
import { Text } from '../../react/text/Text';
import { Timeline } from '../../react/timeline/Timeline';
import { useAgent } from '../core/AgentProvider';
import type { ChangeRecord } from '../core/types';
import { AgentDiff } from '../diff/AgentDiff';
import { useUndo } from './useUndo';

export interface AgentActivityProps extends ComponentPropsWithRef<'div'> {
  /** Limit the timeline to one proposal. */
  proposalId?: string;
  strings?: Strings<'agentActivity'>;
}

/** Session history, newest first. Undo checks the current value again, even for a whole batch. */
export function AgentActivity({ proposalId, strings, className, ...props }: AgentActivityProps) {
  const m = useMessages('agentActivity', strings);
  const review = useMessages('agentProposal');
  const { changes, proposals, canUndo, name } = useAgent();
  const { locale } = useLocale();
  const focus = useRef<HTMLDivElement>(null);
  const { revert, dialog } = useUndo(focus, strings);
  const entries = Array.from(changes.values()).filter(r => r.appliedAt != null &&
    (proposalId == null || r.proposalId === proposalId)).reverse().sort((a,b) => b.appliedAt! - a.appliedAt!);
  const groups = new Map<string, ChangeRecord[]>();
  const availability = new Map(entries.map(r => [r, canUndo(r.change.id)]));
  for (const r of entries) {
    if (availability.get(r) !== true) continue;
    if (!groups.has(r.proposalId)) groups.set(r.proposalId, []);
    groups.get(r.proposalId)!.push(r);
  }
  const findings = new Map(proposals.map(p => [p.id, p.finding]));
  const time = new Intl.DateTimeFormat(locale, { timeStyle: 'short' });
  const machine = useKit().purpose === 'machine';
  return <div {...props} className={cx('able-AgentActivity', className)}>
    <Group ref={focus} tabIndex={-1} aria-label={m.label} className="able-AgentActivity-log">
      {!entries.length ? <Text tone="secondary">{m.empty}</Text> :
        <Timeline events={entries.map(r => {
          const { change, status } = r;
          const group = groups.get(r.proposalId) ?? [];
          const undoBatch = group.length > 1 && group[0] === r ? canUndo(group.map(other => other.change.id)) : undefined;
          const finding = findings.get(r.proposalId);
          const date = new Date(r.appliedAt!);
          const by = r.resolution ? review.completed : r.direct ? m.direct(name) : r.edited ? m.edited : m.accepted;
          const allowed = availability.get(r);
          const reason = status === 'undone' ? m.undone : status === 'applying' ? m.undoing :
            machine ? m.noUndo : r.resolution ? review.irreversible : r.undoUnavailable ?? (allowed === true ? undefined : allowed);
          return {
            id: change.id, title: change.label, time: time.format(date) + ' · ' + by, dateTime: date.toISOString(),
            icon: status === 'undone' ? 'undo' : 'check',
            detail: <>
              <AgentDiff before={change.before} after={change.after} applied />
              {r.error && <Text role="callout" tone="danger">{r.error}</Text>}
              {reason ? <Text role="callout" tone="secondary">{reason}</Text> :
                <Inline>
                  <Button variant="outline" size="small" iconStart={<Icon name="undo" />}
                    onPress={() => revert([r])}>{m.undo}</Button>
                  {typeof undoBatch === 'string' && <Text role="callout" tone="secondary">{undoBatch}</Text>}
                  {undoBatch === true &&
                    <Button variant="ghost" size="small" aria-label={finding && m.undoGroup(finding)}
                      onPress={() => revert(group)}>{m.undoAll}</Button>}
                </Inline>}
            </>,
          };
        })} />}
    </Group>
    {dialog}
  </div>;
}
