'use client';

import { useEffect, type ComponentPropsWithRef } from 'react';
import { useLocale } from 'react-aria-components';
import { Button, cx, Icon, Spinner, TextMorph, useMessages, type Strings } from '../../react';
import { useLiveRegion } from '../../react/live-region/useLiveRegion';
import { useAgent } from '../core/AgentProvider';
import { isPendingChange } from '../core/store';
import type { AgentMessage, AgentRun } from '../core/types';
import { blocks, plainText } from '../streaming/markdown';

export interface AgentStatusProps extends ComponentPropsWithRef<'div'> {
  run?: AgentRun;
  showStop?: boolean;
  readReplies?: boolean;
  strings?: Strings<'agentStatus'>;
}

export function isWorking(run: AgentRun) {
  return run.status === 'thinking' || run.status === 'working';
}

/** Paragraphs of the run's reply that can no longer change. */
function finished(messages: readonly AgentMessage[], runId: string) {
  const reply = messages.findLast(item => item.runId === runId && item.role === 'agent');
  if (!reply) return [];
  const parts = blocks(reply.text);
  if ((reply.status === 'streaming' || reply.status === 'stopped') && !/\n[ \t]*\r?\n$/.test(reply.text)) parts.pop();
  return parts;
}

/** One polite channel for the run. Step labels can change without being spoken. */
export function AgentStatus({ run: supplied, showStop, readReplies = true, strings, className, ...rest }: AgentStatusProps) {
  const { run: current, changes, stop, name, store, offline } = useAgent();
  const { locale } = useLocale();
  const m = useMessages('agentStatus', strings);
  const [live, announce] = useLiveRegion();
  const run = supplied ?? current;
  const state = offline && !supplied ? 'offline' : run.status;
  const count = Array.from(changes.values()).filter(isPendingChange).length;
  const label = state === 'idle' ? '' : state === 'working' ? run.steps.find(s => s.status === 'running')?.label ?? m.working :
    state === 'waiting' && count ? m.review(count, locale) : m[state];

  // Subscribe directly so a reply that finishes in one React batch is still announced.
  useEffect(() => {
    if (supplied) return;
    let previous = store.getSnapshot().run;
    // Remounting mid-run (the Sheet's peek swaps the tree) must not repeat the start or earlier paragraphs.
    let current = isWorking(previous) ? previous.id : undefined;
    let spoken = current === undefined ? 0 : finished(store.getSnapshot().messages, previous.id).length;
    let pending: string[] = [];
    let start: ReturnType<typeof setTimeout> | undefined;
    let flush: ReturnType<typeof setTimeout> | undefined;
    function speak() {
      if (pending.length) announce(pending.join(' '));
      pending = [];
      flush = undefined;
    }
    function update() {
      const { run, messages } = store.getSnapshot();
      if (isWorking(run) && current !== run.id) {
        current = run.id;
        spoken = 0;
        start = setTimeout(() => announce(m.start(name)), 1000);
      }
      if (readReplies && isWorking(previous)) {
        const parts = finished(messages, run.id);
        if (parts.length > spoken) {
          pending.push(...parts.slice(spoken).map(plainText).filter(Boolean));
          spoken = parts.length;
          flush ??= setTimeout(speak, 1500);
        }
      }
      if (isWorking(previous) && !isWorking(run)) {
        clearTimeout(start);
        start = undefined;
        if (run.status === 'stopped' || run.status === 'failed') {
          clearTimeout(flush);
          if (run.status === 'failed') pending = [];
          pending.push(run.error || m[run.status]);
          speak();
        } else {
          pending.push(m.replied(name));
          if (!flush) speak();
        }
      }
      previous = run;
    }
    if (isWorking(previous)) update();
    const unsubscribe = store.subscribe(update);
    return () => { unsubscribe(); clearTimeout(start); clearTimeout(flush); };
  }, [store, supplied, readReplies, m, name, announce]);

  return <div {...rest} className={cx('able-AgentStatus', className)} data-state={state}>
    <span className="able-AgentStatus-symbol" aria-hidden="true">
      {isWorking(run) ? <Spinner aria-label={label} /> : state !== 'idle' &&
        <Icon name={state === 'failed' ? 'danger' : state === 'offline' ? 'offline' : state === 'stopped' ? 'stop' :
          state === 'waiting' ? 'sparkle' : 'check'} size="small" />}
    </span>
    <TextMorph title={label} reserve={[m.thinking, m.working, m.waiting, m.done, m.failed, m.stopped, m.offline]}>{label}</TextMorph>
    {showStop && isWorking(run) && <Button variant="ghost" size="small" onPress={stop}>{m.stop}</Button>}
    {!supplied && live}
  </div>;
}
