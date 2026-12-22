'use client';

import type { ComponentPropsWithRef } from 'react';
import { Button, cx, Icon, Inline, Segment, SegmentedControl, TextMorph, useMessages, type Strings } from '../../react';
import { useAgent } from '../core/AgentProvider';
import type { AgentSession } from '../core/types';

export interface AgentSessionBarProps extends ComponentPropsWithRef<'div'> {
  session: AgentSession;
  onSessionChange?(id: string): void;
  strings?: Strings<'agentSession'>;
}

/** Identify a connected caller and keep Pause and Disconnect next to its name. */
export function AgentSessionBar({ session, onSessionChange, strings, className, ...rest }: AgentSessionBarProps) {
  const { store, sessions, name } = useAgent();
  const m = useMessages('agentSession', strings);
  const external = session.caller ? session : sessions.find(s => s.caller);
  const paused = external?.status === 'paused';
  const caller = external?.caller && external.caller.name + ' · ' + m.via;
  return <div {...rest} className={cx('able-AgentSessionBar', className)}>
    {sessions.length > 1 && onSessionChange && <SegmentedControl size="small" fullWidth aria-label={m.sessions}
      value={session.id} onChange={onSessionChange}>
      {sessions.map(s => <Segment key={s.id} value={s.id}>{s.caller?.name ?? name}</Segment>)}
    </SegmentedControl>}
    {external?.caller && <div className="able-AgentSessionBar-row">
      <div className="able-AgentSessionBar-info">
        <Icon name="sparkle" size="small" />
        <span title={caller} className="able-AgentSessionBar-name">{caller}</span>
        <span className="able-AgentSessionBar-status" data-state={external.status}>
          <span aria-hidden className="able-AgentSessionBar-dot" />
          <TextMorph reserve={[m.paused, m.waiting, m.connected]}>
            {paused ? m.paused : external.status === 'waiting' ? m.waiting : m.connected}
          </TextMorph>
        </span>
      </div>
      <Inline className="able-AgentSessionBar-actions">
        <Button size="small" variant="ghost" onPress={() => paused ? store.resumeSession(external.id) : store.pauseSession(external.id)}>
          <TextMorph reserve={[m.pause, m.resume]}>{paused ? m.resume : m.pause}</TextMorph>
        </Button>
        <Button size="small" variant="ghost" tone="danger" onPress={() => { store.closeSession(external.id);
          onSessionChange?.(store.getSnapshot().session.id);
          requestAnimationFrame(() => store.open()); }}>{m.disconnect}</Button>
      </Inline>
    </div>}
  </div>;
}
