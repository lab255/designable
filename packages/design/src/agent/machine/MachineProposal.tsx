'use client';

import { useEffect, useId, useRef, useState, type ComponentPropsWithRef, type ReactNode } from 'react';
import { useLocale } from 'react-aria-components';
import { InterlockList, type Permissive } from '../../machine/interlock-list/InterlockList';
import { Button } from '../../react/button/Button';
import { Icon } from '../../react/icon/Icon';
import { Inline } from '../../react/layout/Layout';
import type { Strings } from '../../react/messages/catalogue';
import { useMessages } from '../../react/messages/Messages';
import { useKit } from '../../react/provider/DesignProvider';
import { cx } from '../../react/shared';
import { TextMorph } from '../../react/text-morph/TextMorph';
import { Text } from '../../react/text/Text';
import { useAgent } from '../core/AgentProvider';
import { isPendingChange } from '../core/store';
import type { AgentChange, AgentProposal, AgentValue } from '../core/types';
import { AgentDiff, formatAgentValue } from '../diff/AgentDiff';

export interface MachineProposalProps extends ComponentPropsWithRef<'div'> {
  proposal: AgentProposal;
  tag?: string;
  /** Live reading and translated quality. Also check quality in the scope's check function. */
  process: { value: AgentValue; quality: string; isInvalid?: boolean };
  interlocks: readonly Permissive[];
  /** Alarm thresholds in the operating range's unit. */
  alarms?: { low?: number; high?: number };
  /** Evidence, for example AgentSources. */
  sources?: ReactNode;
  /** Open the owning screen with change.after prefilled. Return its review heading once mounted. */
  onReview(change: AgentChange): HTMLElement | null | Promise<HTMLElement | null>;
  strings?: Strings<'agentMachine'>;
}

function Limits({ change, alarms, strings }: Pick<MachineProposalProps, 'alarms' | 'strings'> & { change: AgentChange }) {
  const m = useMessages('agentMachine', strings);
  const t = useMessages('agentTarget');
  const { locale } = useLocale();
  if (!change.limits) return null;
  const { low, high, unit } = change.limits;
  const format = (value: number) => formatAgentValue({ value, unit }, locale);
  const position = (value: number) => ((value - low) / (high - low)) * 100 + '%';
  const ticks = (['low', 'high'] as const).filter(key => alarms?.[key] != null);
  const proposed = change.after.value;
  return <div className="able-AgentMachineProposal-limits">
    {t.limits(low.toLocaleString(locale) + '–' + format(high))}
    {high > low && <div aria-hidden className="able-AgentMachineProposal-scale">
      {ticks.map(key => {
        const value = alarms![key]!;
        return value >= low && value <= high && <span key={key} style={{ insetInlineStart: position(value) }} />;
      })}
      {typeof proposed === 'number' && proposed >= low && proposed <= high &&
        <strong style={{ insetInlineStart: position(proposed) }} />}
    </div>}
    <Inline justify="between">{ticks.map(key => <span key={key}>{m[key]} {format(alarms![key]!)}</span>)}</Inline>
  </div>;
}

/** Explain one setpoint change. Review opens the operator’s screen and focuses its heading.
 * The screen alone owns the guard and calls confirmOnScreen. Kiosks show explanation only. */
export function MachineProposal({ proposal, tag, process, interlocks, alarms, sources, onReview, strings,
  className, ...props }: MachineProposalProps) {
  const { proposals, changes, reject, refresh, store, offline } = useAgent();
  const kit = useKit();
  const { locale } = useLocale();
  const m = useMessages('agentMachine', strings);
  const core = useMessages('agentCore');
  const uid = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const [error, setError] = useState(false);
  const [opening, setOpening] = useState(false);
  const registered = proposals.find(p => p.id === proposal.id);
  const record = registered?.changes.length === 1 && changes.get(registered.changes[0]!.id);
  const target = record ? record.change.target : undefined;
  // Latch a failed scope check even when the signal recovers before Review.
  useEffect(() => {
    if (target) refresh(target);
  }, [target, refresh, process, interlocks]);
  if (!registered || !record) return null;
  const { change, status, current } = record;
  const { before, after, limits } = change;
  const outside = limits && (typeof after.value !== 'number' || !Number.isFinite(after.value) ||
    !(limits.high > limits.low) || after.unit !== limits.unit || after.value < limits.low || after.value > limits.high);
  const blocked = interlocks.some(item => item.state !== 'met');
  const stale = status === 'stale' || status === 'conflict' || offline || process.isInvalid || !!store.options.policy?.blocked;
  const done = status === 'applied' || status === 'rejected';
  const superseded = record.supersededBy !== undefined;
  const state = done ? status : superseded ? 'stale' : blocked || outside ? 'blocked' : stale ? 'stale' :
    status === 'applying' || status === 'accepted' ? 'applying' : status === 'failed' ? 'failed' : 'proposed';
  const issue = superseded ? record.error ?? core.superseded : offline ? core.offline : store.options.policy?.blocked ?? (process.isInvalid ? process.quality :
    status === 'conflict' && current ? m.moved(formatAgentValue(before, locale), formatAgentValue(current, locale)) :
      outside ? m.outside : record.error);
  const operator = kit.purpose === 'machine' && kit.language === 'technical';

  async function review() {
    refresh(change.target);
    if (store.getSnapshot().changes.get(change.id) !== record) return;
    setOpening(true);
    setError(false);
    try {
      const node = await onReview(change);
      if (!node?.isConnected || !node.matches('h1,h2,h3,h4,h5,h6,[role="heading"]')) {
        setError(true);
        return;
      }
      node.tabIndex = -1;
      node.focus();
    } catch {
      setError(true);
    } finally {
      setOpening(false);
    }
  }

  return <div {...props} className={cx('able-AgentMachineProposal', className)} role="group" aria-labelledby={uid}
    data-state={state} data-agent-change={change.id}>
    <Inline justify="between">
      <h3 ref={heading} tabIndex={-1} id={uid}>{tag && <span>{tag} · </span>}{change.label}</h3>
      {/* The store already announces rejection. */}
      <span role={status === 'rejected' ? undefined : 'status'} className="able-AgentMachineProposal-state">
        <Icon name={state === 'applied' ? 'check' : state === 'rejected' ? 'close' :
          state === 'proposed' ? 'sparkle' : state === 'applying' ? 'clock' : 'warning'} /> <TextMorph reserve={[m.proposed, m.stale, m.blocked, m.applied, m.rejected, m.applying, m.failed]}>{m[state]}</TextMorph>
      </span>
    </Inline>
    <AgentDiff before={before} after={after} applied={status === 'applied'} delta />
    <Limits change={change} alarms={alarms} strings={strings} />
    <Inline justify="between">
      <Text role="callout" tone="secondary">{m.process}</Text>
      <Text role="headline" numeric>{formatAgentValue(process.value, locale)} · {process.quality}</Text>
    </Inline>
    {!!interlocks.length && <InterlockList items={interlocks} label={m.interlocks} />}
    <div>{registered.finding}</div>
    {(change.reason || registered.reason) && <Text role="callout" tone="secondary">{change.reason ?? registered.reason}</Text>}
    {sources}
    {!done && (issue || error) && <div role="status">{issue || m.unavailable}</div>}
    {(isPendingChange(record) || state === 'applying') && <Inline gap="md">
      {operator && <Button variant="outline" isPending={opening}
        isDisabled={state !== 'proposed' && state !== 'failed'} onPress={review}>{m.review}</Button>}
      <Button variant="ghost" isDisabled={opening || state === 'applying'} onPress={() => {
        heading.current?.focus();
        reject(change.id);
      }}>{m.dismiss}</Button>
    </Inline>}
  </div>;
}
