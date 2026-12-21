import { defineMessages } from '../../react/messages/catalogue';
import type { AgentCallRecord, AgentCaller, AgentMode, AgentSession, ExternalSession } from './types';

export const sessionStrings = defineMessages('agentSession', {
  unattended: 'The person is not available to approve this.',
  disconnected: 'The person disconnected.',
  interrupted: 'Stopped while the write was running. Its outcome is pending.',
  expired: (name: string) => name + ' stopped waiting.',
}).agentSession;

/** A connection has a stable identity. Snapshots contain immutable summaries, never live handles. */
export class Connection implements ExternalSession {
  readonly caller: AgentCaller;
  paused = false;
  closed = false;
  constructor(
    readonly id: string,
    caller: AgentCaller,
    private host: {
      mode(): AgentMode;
      calls(): readonly AgentCallRecord[];
      notify(): void;
      close(): void;
      call: ExternalSession['call'];
    },
  ) {
    this.caller = Object.freeze({ ...caller });
  }
  get mode() { return this.host.mode(); }
  get status() { return this.snapshot().status; }
  snapshot(): AgentSession {
    const calls = this.host.calls().filter(c => c.sessionId === this.id);
    const waiting = calls.some(c => c.endedAt == null && ['awaiting', 'conflict', 'handoff'].includes(c.status));
    return {
      id: this.id, caller: this.caller, mode: this.mode, runId: calls.at(-1)?.runId,
      status: this.closed ? 'stopped' : this.paused ? 'paused' : waiting ? 'waiting' :
        calls.some(c => c.endedAt == null) ? 'working' : 'idle',
    };
  }
  call: ExternalSession['call'] = (...args) => this.host.call(...args);
  pause = () => {
    if (this.closed || this.paused) return;
    this.paused = true;
    this.host.notify();
  };
  resume = () => {
    if (this.closed || !this.paused) return;
    this.paused = false;
    this.host.notify();
  };
  close = () => {
    if (this.closed) return;
    this.closed = true;
    this.host.close();
  };
}
