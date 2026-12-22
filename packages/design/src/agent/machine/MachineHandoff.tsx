'use client';

import { useEffect, useId, type ComponentPropsWithRef } from 'react';
import { Button, cx, Icon, Inline, Text, useMessages, type Strings } from '../../react';
import { RequestHeading } from '../dock/RequestHeading';
import { useAgent } from '../core/AgentProvider';
import type { AgentCallRecord } from '../core/types';
import { AgentDiff } from '../diff/AgentDiff';
import { describe } from '../call/requests';

export interface MachineHandoffProps extends ComponentPropsWithRef<'div'> {
  call: AgentCallRecord;
  /** Change this when a host interlock, reading or operating mode changes. */
  plantRevision?: number | string;
  strings?: Strings<'agentMachine'>;
}

/** Opens the operator's review only. The tool's handoff must focus the review heading.
 * Recheck the process and the expected value inside the screen's guarded control. */
export function MachineHandoff({ call, plantRevision, strings, className, ...rest }: MachineHandoffProps) {
  const { store, refresh, handoff, dismiss, offline } = useAgent();
  const m = useMessages('agentMachine', strings);
  const id = useId();
  const c = store.call(call.id) ?? call;
  const change = c.changes[0];
  const target = change?.target;
  useEffect(() => {
    if (target && c.status === 'handoff') refresh(target);
  }, [refresh, c.id, c.status, target, plantRevision, offline]);
  if (!change || c.risk !== 'physical') return null;
  const issue = c.outOfDate ?? c.error ?? (offline ? store.strings.offline : store.options.policy?.blocked);
  const state = c.status === 'done' ? 'applied' : ['denied', 'cancelled', 'expired'].includes(c.status) ? 'dismissed' :
    c.outOfDate || c.status === 'conflict' || c.status === 'failed' ? 'stale' : issue ? 'blocked' : c.inReview ? 'reviewing' : 'ready';
  return <div {...rest} className={cx('able-AgentMachineHandoff', className)} data-state={state} data-agent-call={c.id}
    role="group" aria-labelledby={id}>
    <RequestHeading id={id}>{c.caller && c.caller.name + ' · '}{change.label}</RequestHeading>
    <AgentDiff before={change.before} after={change.after} applied={state === 'applied'} delta />
    <Text role="callout">{describe(store, c)}</Text>
    <Inline><Icon name={state === 'applied' ? 'check' : issue ? 'warning' : 'sparkle'} />
      {m[state]}{issue && ' · ' + issue}</Inline>
    {c.status === 'handoff' && <Inline className="able-AgentDock-actions">
      <Button variant="outline" isDisabled={state !== 'ready'} onPress={() => {
        refresh(change.target);
        if (store.call(c.id) === c) handoff(c.id);
      }}>{m.review}</Button>
      <Button variant="ghost" isDisabled={c.inReview} onPress={() => dismiss(c.id)}>{m.dismiss}</Button>
    </Inline>}
  </div>;
}
