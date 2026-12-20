'use client';

import { useLayoutEffect, useRef, useState, type ComponentPropsWithRef, type ReactNode } from 'react';
import { Group } from 'react-aria-components';
import { Button, cx, Disclosure, Icon, Text, useKit, useMessages, type Strings } from '../../react';
import { useAgent } from '../core/AgentProvider';
import type { AgentMessage as Message, AgentProposal } from '../core/types';
import { ProposalCard } from '../proposal/ProposalCard';
import { AgentSteps } from '../steps/AgentSteps';
import type { StreamingTextProps } from '../streaming/StreamingText';
import { AgentMessage } from './AgentMessage';

export interface AgentThreadProps extends ComponentPropsWithRef<'section'> {
  messages?: readonly Message[];
  emptyState?: ReactNode;
  renderText?: StreamingTextProps['renderText'];
  renderProposal?(proposal: AgentProposal): ReactNode;
  strings?: Strings<'agentThread'>;
}

/** Oldest first. New text follows the bottom until you scroll away to read. */
export function AgentThread({ messages: supplied, emptyState, renderText, renderProposal, strings, children,
  className, ...rest }: AgentThreadProps) {
  const { messages: history, proposals, changes, runs, send, cancel } = useAgent();
  const machine = useKit().purpose === 'machine';
  const m = useMessages('agentThread', strings);
  const messages = supplied ?? history;
  const viewport = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const [away, setAway] = useState(false);
  const [expanded, setExpanded] = useState(false);
  function latest() {
    const node = viewport.current!;
    node.scrollTop = node.scrollHeight;
    follow.current = true;
    setAway(false);
  }
  useLayoutEffect(() => {
    const node = viewport.current!;
    const resize = new ResizeObserver(() => {
      if (follow.current) latest();
      else if (node.scrollHeight - node.scrollTop <= node.clientHeight + 2) latest();
      else setAway(true);
    });
    resize.observe(node);
    resize.observe(body.current!);
    latest();
    return () => resize.disconnect();
  }, []);
  useLayoutEffect(() => {
    if (follow.current) latest();
  }, [messages]);

  const previous = new Set<string>();
  const latestUser = messages.findLast(item => item.role === 'user' && item.status !== 'queued');
  if (machine && latestUser) {
    for (const message of messages) {
      if (message === latestUser) break;
      if (message.runId !== latestUser.runId) previous.add(message.runId);
    }
    for (const message of messages) if (message.proposalIds?.length || message.status === 'queued') previous.delete(message.runId);
  }
  function turn(message: Message) {
    const agent = message.role === 'agent';
    const run = agent && runs.find(r => r.id === message.runId);
    const user = agent && messages.find(item => item.runId === message.runId && item.role === 'user');
    const files = message.context?.filter(item => item.file);
    const cards = proposals.filter(p => message.proposalIds?.includes(p.id));
    const changed = cards.some(p => p.changes.some(c => changes.get(c.id)?.appliedAt != null));
    return <AgentMessage key={message.id} role={message.role} time={message.time} text={message.text}
      strings={strings} sources={message.sources} status={message.status} renderText={renderText}
      error={run ? run.error : undefined} changed={changed}
      onRetry={user ? () => void send(user.text, user.context) : undefined}
      onCancel={() => { viewport.current?.focus(); cancel(message.id); }}
      attachments={<>
        {files?.map(file => <Text key={file.id} role="footnote"><Icon name="attach" size="small" /> {file.label}</Text>)}
        {run && <AgentSteps steps={run.steps} status={run.status} strings={strings} />}
        {cards.map(p => <div key={p.id} data-agent-proposal={p.id}>
          {renderProposal ? renderProposal(p) : <ProposalCard proposal={p} />}
        </div>)}
      </>} />;
  }
  return <section aria-label={m.label} {...rest} className={cx('able-AgentThread', className)}>
    <Group ref={viewport} tabIndex={0} className="able-AgentThread-scroll"
      onScroll={() => {
        const node = viewport.current!;
        follow.current = node.scrollHeight - node.scrollTop <= node.clientHeight + 2;
        setAway(!follow.current);
      }}>
      <div ref={body} className="able-AgentThread-body">
        {previous.size > 0 && <Disclosure title={m.earlier} isExpanded={expanded} onExpandedChange={open => {
          follow.current = false;
          setExpanded(open);
        }}>
          {messages.filter(item => previous.has(item.runId)).map(turn)}
        </Disclosure>}
        {!messages.length && emptyState}
        {messages.filter(item => !previous.has(item.runId)).map(turn)}
        {children}
      </div>
    </Group>
    <div className="able-AgentThread-latest" data-visible={away || undefined}>
      <Button size="small" variant="outline" iconStart={<Icon name="arrow-down" />} onPress={() => {
        viewport.current?.focus();
        latest();
      }}>{m.latest}</Button>
    </div>
  </section>;
}
