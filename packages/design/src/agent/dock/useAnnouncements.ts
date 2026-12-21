'use client';

import { useEffect, useLayoutEffect, useState } from 'react';
import { useLiveRegion } from '../../react/live-region/useLiveRegion';
import { useMessages, type Strings } from '../../react';
import { useAgent } from '../core/AgentProvider';
import type { AgentSnapshot, AgentStore } from '../core/store';
import { active, outcome, progress, requestTitle, requests } from '../call/requests';
import { blocks, plainText } from '../streaming/markdown';

function finished({ messages, session }: AgentSnapshot) {
  return messages.filter(item => item.runId === session.runId && item.role === 'agent' && !item.note).flatMap(reply => {
    const parts = blocks(reply.text);
    if ((reply.status === 'streaming' || reply.status === 'stopped') && !/\n[ \t]*\r?\n$/.test(reply.text)) parts.pop();
    return parts.map(plainText).filter(Boolean);
  });
}

// Keep queued speech with the pane across open, peek and close. Standalone
// docks and launchers fill in when no pane is mounted for the conversation.
type Host = 'pane' | 'dock' | 'launcher';
const regions = new WeakMap<AgentStore, Map<(owner: boolean) => void, Host>>();

function useRegionOwner(store: AgentStore, host: Host) {
  const [owner, setOwner] = useState(false);
  useLayoutEffect(() => {
    const group = regions.get(store) ?? new Map<(owner: boolean) => void, Host>();
    regions.set(store, group);
    function elect() {
      const entries = Array.from(group);
      const first = entries.find(([, h]) => h === 'pane') ?? entries.find(([, h]) => h === 'dock') ?? entries[0];
      group.forEach((_, set) => set(first?.[0] === set));
    }
    group.set(setOwner, host);
    elect();
    return () => {
      group.delete(setOwner);
      elect();
    };
  }, [store, host]);
  return owner;
}

/** Observe the store directly so a whole turn in a single React batch is still spoken. */
export function useAnnouncements(strings?: Strings<'agentDock'>, host: Host = 'dock') {
  const { store, name } = useAgent();
  const m = useMessages('agentDock', strings);
  const calls = useMessages('agentCall');
  const [live, announce] = useLiveRegion();
  const owner = useRegionOwner(store, host);
  useEffect(() => {
    if (!owner) return;
    let previous = store.getSnapshot();
    let spoken = finished(previous).length;
    let pending: string[] = [];
    let start: ReturnType<typeof setTimeout> | undefined;
    let flush: ReturnType<typeof setTimeout> | undefined;
    let review: ReturnType<typeof setTimeout> | undefined;
    let lastProgress = Date.now();
    const group = (s: AgentSnapshot) => requests(s, store.options.purpose === 'machine')[0];
    function speak() {
      clearTimeout(flush);
      flush = undefined;
      if (pending.length) announce(pending.join(' '));
      pending = [];
    }
    function update() {
      const state = store.getSnapshot();
      const { status, session, mode } = state;
      if (active(status) && previous.session.runId !== session.runId) {
        spoken = 0;
        lastProgress = Date.now();
        clearTimeout(start);
        start = setTimeout(() => announce(m.start(name)), 1000);
      }
      if (state.announce === 'paragraphs' && active(previous.status) && previous.messages !== state.messages) {
        const parts = finished(state);
        if (parts.length > spoken) {
          pending.push(...parts.slice(spoken));
          spoken = parts.length;
          flush ??= setTimeout(speak, 1500);
        }
      }
      const request = group(state)?.[0];
      const before = group(previous)?.[0];
      if (request || !active(status) || status === 'paused') clearTimeout(start);
      if (request && request.turnId !== before?.turnId) {
        clearTimeout(review);
        review = setTimeout(() => {
          const batch = group(store.getSnapshot());
          if (!batch) return;
          const c = batch[0]!;
          const title = requestTitle(batch, store, name, calls);
          pending.push(c.executes === 'app' && c.tool === 'ask_user' ? m.asks(c.caller?.name ?? name, title) : m.request(title));
          speak();
        }, 0);
      }
      if (previous.calls !== state.calls) {
        const completed = state.calls.filter(c => c.endedAt != null && previous.calls.find(old => old.id === c.id)?.endedAt == null);
        for (const c of completed) {
          if (c.executes === 'remote' && c.hold !== 'held') continue;
          if (c.error && c.status !== 'cancelled' && mode !== 'auto') pending.push(c.error);
          if (c.effect !== 'write' || c.previewOnly || c.status !== 'done' || mode === 'auto') continue;
          const batch = state.calls.filter(r => r.turnId === c.turnId && r.effect === 'write');
          if (batch.every(r => r.endedAt != null)) {
            pending.push(outcome(batch, calls, store.locale));
            if (batch.some(r => store.canUndo(r.id) === true)) pending.push(m.undo);
          }
        }
        if (completed.length && pending.length) flush ??= setTimeout(speak, 1500);
      }
      if (mode === 'auto' && active(status) && Date.now() - lastProgress >= 10000) {
        lastProgress = Date.now();
        const count = progress(state, m, store.locale);
        if (count) announce(count);
      }
      if (status === 'paused' && previous.status !== status) announce(m.paused);
      if (active(previous.status) && !active(status)) {
        if (status === 'failed') pending = [];
        if (mode === 'auto') {
          const run = state.calls.filter(c => c.runId === session.runId && c.effect === 'write' && c.executes === 'app');
          if (run.length) pending.push(outcome(run, calls, store.locale));
          if (run.some(c => store.canUndo(c.id) === true)) pending.push(m.undo);
        }
        pending.push(session.error || (status === 'done' ? m.replied(name) : m[status]));
        if (!flush || status === 'stopped' || status === 'failed') speak();
      }
      previous = state;
    }
    const unsubscribe = store.subscribe(update);
    return () => { unsubscribe(); clearTimeout(start); clearTimeout(flush); clearTimeout(review); };
  }, [announce, calls, m, name, owner, store]);
  return owner ? live : null;
}
