'use client';

import { useLayoutEffect, useRef, useState, type ComponentPropsWithRef, type ReactNode } from 'react';
import { Group, useLocale } from 'react-aria-components';
import { Button, cx, Disclosure, Icon, Text, useKit, useMessages, type Strings } from '../../react';
import { useAgent } from '../core/AgentProvider';
import type { AgentMessage as Message, AgentCallRecord as Call } from '../core/types';
import { AgentCall, Undo } from '../call/AgentCall';
import { active, outcome, waiting } from '../call/requests';
import type { StreamingTextProps } from '../streaming/StreamingText';
import { AgentMessage } from './AgentMessage';

export interface AgentThreadProps extends ComponentPropsWithRef<'section'> {
  messages?: readonly Message[];
  emptyState?: ReactNode;
  renderText?: StreamingTextProps['renderText'];
  strings?: Strings<'agentThread'>;
}

function Trail({ records, all }: { records: Call[]; all: boolean }) {
  const { locale } = useLocale();
  const m = useMessages('agentCall');
  const first = records[0]!;
  if (records.length === 1 && !all) return <AgentCall call={first} />;
  const writes = records.filter(c => c.effect === 'write');
  return <div className="able-AgentCall-line" tabIndex={-1} data-agent-outcome={first.id}>
    <Disclosure title={<span className="able-AgentCall-title">
      <span className="able-AgentCall-symbol"><Icon name="layers" size="small" /></span>
      <span>{writes.length ? outcome(writes, m, locale) : m.looked(records.length, locale)}</span>
    </span>}>
      {records.map(call => <AgentCall key={call.id} call={call} />)}
    </Disclosure>
    <Undo calls={records} all={all} />
  </div>;
}

/** Follow the work until the reader scrolls back. The conversation itself is never a live region. */
export function AgentThread({ messages: supplied, strings, renderText, emptyState, className, children, ...rest }: AgentThreadProps) {
  const state = useAgent();
  const { calls, session, store, cancel, send, status } = state;
  const messages = supplied ?? state.messages;
  const machine = useKit().purpose === 'machine';
  const m = useMessages('agentThread', strings);
  const viewport = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const spacer = useRef<HTMLDivElement>(null);
  const lastEnd = useRef(0);
  const readingTrail = useRef<ReadonlySet<string>>(undefined);
  const anchor = useRef<{ entry: HTMLElement; offset: number } | undefined>(undefined);
  const welcome = !messages.some(item => item.role !== 'notice');
  const folded = new Set<string>();
  // Leave the trail the reader is looking at open until they return to the end.
  const [reading, setReading] = useState<ReadonlySet<string>>();
  const away = !!reading;
  const [expanded, setExpanded] = useState(false);
  const [interactive, setInteractive] = useState(false);
  function atEnd(node: HTMLElement) {
    return node.scrollHeight - node.scrollTop <= node.clientHeight + 1;
  }
  function latest() {
    const node = viewport.current!;
    node.style.removeProperty('--able-_reading-space');
    body.current!.style.removeProperty('min-block-size');
    node.scrollTop = node.scrollHeight;
    lastEnd.current = node.scrollTop;
    readingTrail.current = undefined;
    anchor.current = undefined;
    setReading(undefined);
  }
  function remember() {
    const node = viewport.current!;
    // If the dock closes while reading, keep the scroll range it made
    // available. Otherwise the browser clamps scrollTop before we can anchor.
    // Notices precede the welcome. Keep their scroll range when the
    // prompts disappear, without leaving the old prompts interactive.
    if (welcome) body.current!.style.minBlockSize = getComputedStyle(body.current!).blockSize;
    const gap = getComputedStyle(node).getPropertyValue('--able-_request');
    const retained = node.style.getPropertyValue('--able-_reading-space');
    if (parseFloat(gap) > (parseFloat(retained) || 0)) node.style.setProperty('--able-_reading-space', gap);
    const top = node.getBoundingClientRect().top;
    const entries = body.current!.querySelectorAll<HTMLElement>(':scope > .able-AgentThread-entry:not(:empty)');
    const entry = Array.from(entries).find(el => el.getBoundingClientRect().top >= top);
    anchor.current = entry && { entry, offset: entry.getBoundingClientRect().top - top };
  }
  function restore() {
    if (!readingTrail.current) return latest();
    const node = viewport.current!;
    const saved = anchor.current;
    if (saved?.entry.isConnected) {
      const delta = saved.entry.getBoundingClientRect().top - node.getBoundingClientRect().top - saved.offset;
      if (Math.abs(delta) >= 0.5) node.scrollTop += delta;
    }
    // Expanding Earlier can create overflow without changing scrollTop.
    if (!atEnd(node)) setReading(readingTrail.current);
    else if (node.hasAttribute('data-away')) latest();
  }
  useLayoutEffect(() => {
    const node = viewport.current!;
    const resize = new ResizeObserver(restore);
    resize.observe(node);
    resize.observe(body.current!);
    resize.observe(spacer.current!);
    latest();
    return () => resize.disconnect();
  }, []);
  useLayoutEffect(() => {
    setInteractive(!!body.current?.querySelector('button:enabled,a[href],[tabindex="0"]'));
    restore();
  }, [messages, calls, status, reading]);

  const latestUser = messages.findLast(item => item.role === 'user' && item.status !== 'queued');
  const previous = new Set<string>();
  if (machine && latestUser) {
    for (const message of messages) {
      if (message === latestUser) break;
      if (message.runId !== latestUser.runId && !message.callIds && message.status !== 'queued') previous.add(message.id);
    }
  }
  const rendered = new Set<string>();
  const entries = new Set(messages.flatMap(msg => msg.callIds ?? []));
  const visible = calls.filter(c => entries.has(c.id) || c.parentId && entries.has(c.parentId));
  // A split draft can already have a result while its parent is still in the dock.
  // Keep these lines together at the original message, outside any folded run.
  const childrenByParent = new Map<string, Call[]>();
  for (const c of visible) if (c.parentId) {
    if (!childrenByParent.has(c.parentId)) childrenByParent.set(c.parentId, []);
    childrenByParent.get(c.parentId)!.push(c);
  }
  function line(c: Call) {
    if (c.parentId && entries.has(c.parentId)) return null;
    const nested = childrenByParent.get(c.id);
    if (nested) return <div key={c.id} className="able-AgentThread-family">
      <AgentCall call={c} />
      <div data-agent-parent={c.id}>
        {nested.map(child => <AgentCall key={child.id} call={child} />)}
      </div>
    </div>;
    if (rendered.has(c.id) || waiting(c) && !(c.status === 'conflict' && c.endedAt != null)) return null;
    const run = visible.filter(item => item.runId === c.runId && item.sessionId === c.sessionId &&
      !item.parentId && !childrenByParent.has(item.id));
    const ended = c.runId !== session.runId || !active(status);
    const auto = c.executes === 'app' && c.effect === 'write' && ended && run.some(item => item.effect === 'write' && item.risk === 'reversible' &&
      item.decision === 'run' && item.decidedBy === 'mode');
    const group = run.filter(item => item.turnId === c.turnId && item.executes === 'app' && item.effect === 'write');
    if (c.executes === 'app' && c.effect === 'write' && group.some(waiting) && c.skipped) return null;
    let records = [c];
    if (auto) records = run.filter(item => item.executes === 'app' && item.effect === 'write' && (!waiting(item) || item.status === 'conflict'));
    else if (c.executes === 'app' && c.effect === 'write' && group.every(item => item.endedAt != null && !waiting(item))) records = group;
    else if (c.executes === 'app' && c.status === 'done' && c.effect !== 'write' && c.tool !== 'ask_user' && c.tool !== 'present_options') {
      const start = messages.findIndex(msg => msg.callIds?.includes(c.id));
      for (const msg of messages.slice(start + 1)) {
        const next = msg.callIds && store.call(msg.callIds[0]!);
        if (!next || next.parentId || childrenByParent.has(next.id) || next.executes !== 'app' || next.turnId !== c.turnId || next.status !== 'done' || next.effect === 'write' ||
          next.tool === 'ask_user' || next.tool === 'present_options') break;
        records.push(next);
      }
    }
    if (!records.length) return null;
    if (reading && !reading.has(c.id)) records = [c];
    const summary = auto && (!reading || reading.has(c.id));
    if (records.length > 1 || summary) folded.add(c.id);
    records.forEach(item => rendered.add(item.id));
    return <Trail key={c.id} records={records} all={summary} />;
  }
  const bylines = new Set<string>();
  function turn(message: Message) {
    const run = visible.filter(c => c.runId === message.runId);
    const user = messages.find(item => item.runId === message.runId && item.role === 'user');
    const files = message.context?.filter(item => item.file);
    const records = visible.filter(c => message.callIds?.includes(c.id));
    const error = message.status === 'failed' ? (message.runId === session.runId ? session.error : undefined) : undefined;
    const show = !records.length || !!message.text || !!message.sources?.length || !['complete', 'streaming'].includes(message.status);
    const byline = machine && show && !message.note && message.turnId && message.role + ':' + message.turnId;
    const continuation = byline && bylines.has(byline);
    if (byline) bylines.add(byline);
    const caller = state.sessions.find(s => s.id === message.sessionId)?.caller;
    return <div key={message.id} className="able-AgentThread-entry">
      {records.map(line)}
      {show && <AgentMessage data-continuation={continuation || undefined} role={message.note ? 'notice' : message.role} time={message.time}
        text={message.text === error ? undefined : message.text} author={caller?.name} strings={strings}
        sources={message.sources} status={message.status} renderText={renderText}
        error={error} changed={run.some(c => c.effect === 'write' && c.status === 'done' && !c.previewOnly && !c.undone)}
        onContinue={status === 'cut_off' && message.runId === session.runId ? () => void store.continue() : undefined} onRetry={user ? () => void send(user.text, user.context) : undefined}
        onCancel={() => { viewport.current?.focus(); cancel(message.id); }}
        attachments={files?.map(file => <Text key={file.id} role="footnote"><Icon name="attach" size="small" /> {file.label}</Text>)} />}
    </div>;
  }
  return <section aria-label={m.label} {...rest} className={cx('able-AgentThread', className)}>
    <Group ref={viewport} tabIndex={interactive ? -1 : 0} className="able-AgentThread-scroll" data-away={away || undefined}
      onScroll={() => {
        const node = viewport.current!;
        // A scroll event queued by latest() can arrive after a reflow has
        // moved the end. Only an actual move away should stop following.
        if (atEnd(node) || (!readingTrail.current && node.scrollTop === lastEnd.current)) return latest();
        remember();
        readingTrail.current ??= folded;
        setReading(readingTrail.current);
      }}>
      <div ref={body} className="able-AgentThread-body">
        {previous.size > 0 && <Disclosure title={m.earlier} isExpanded={expanded} onExpandedChange={open => {
          anchor.current = undefined;
          readingTrail.current = open ? folded : undefined;
          setExpanded(open);
        }}>{messages.filter(item => previous.has(item.id)).map(turn)}</Disclosure>}
        {messages.filter(item => !previous.has(item.id)).map(turn)}
        {welcome && emptyState}
        {children}
      </div>
      <div className="able-AgentThread-latest" data-visible={away || undefined}>
        <Button size="small" variant="outline" iconStart={<Icon name="arrow-down" />} onPress={() => {
          viewport.current?.focus();
          latest();
        }}>{m.latest}</Button>
      </div>
      <div ref={spacer} className="able-AgentThread-space" aria-hidden />
    </Group>
  </section>;
}
