'use client';

import { useCallback, type ComponentPropsWithRef, type ReactNode } from 'react';
import { useLocale } from 'react-aria-components';
import { Button, cx, Icon, useMessages, type Strings } from '../../react';
import { useAgent } from '../core/AgentProvider';
import type { AgentMessage as Message, AgentSource } from '../core/types';
import { AgentCitation, AgentSources } from '../sources/AgentSources';
import { StreamingText, type StreamingTextProps } from '../streaming/StreamingText';

// Preserve the headless type alongside the component of the same name.
export type AgentMessage = Message;

export interface AgentMessageProps extends Omit<ComponentPropsWithRef<'article'>, 'role'> {
  role: Message['role'];
  author?: string;
  time: number | string;
  dateTime?: string;
  status?: Message['status'];
  text?: string;
  sources?: readonly AgentSource[];
  attachments?: ReactNode;
  actions?: ReactNode;
  error?: string;
  changed?: boolean;
  onRetry?(): void;
  onCancel?(): void;
  renderText?: StreamingTextProps['renderText'];
  strings?: Strings<'agentThread'>;
}

/** One labelled turn. User text stays literal, including Markdown and references. */
export function AgentMessage({ role, author, time, dateTime, status = 'complete', text, sources, attachments, actions,
  error, changed, onRetry, onCancel, renderText, strings, children, className, ...rest }: AgentMessageProps) {
  const { name, offline } = useAgent();
  const { locale } = useLocale();
  const m = useMessages('agentThread', strings);
  const who = author ?? (role === 'user' ? m.you : role === 'notice' ? m.notice : role === 'error' ? m.error : name);
  const when = typeof time === 'number' ? new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(time) : time;
  const citation = useCallback((number: number) => {
    const source = sources?.[number - 1];
    return source && <AgentCitation number={number} source={source} />;
  }, [sources]);
  const failed = status === 'failed' || role === 'error';
  const copy = text && role === 'agent' && status !== 'streaming';
  return <article aria-label={m.by(who, when)} aria-busy={status === 'streaming'} {...rest}
    data-role={role} data-status={status} className={cx('able-AgentMessage', className)}>
    <div className="able-AgentMessage-by">
      {role === 'agent' && <Icon name="sparkle" size="small" />}
      <span>{who}</span>
      <time dateTime={dateTime ?? (typeof time === 'number' ? new Date(time).toISOString() : time)}>{when}</time>
    </div>
    {children ?? (role === 'agent' ? <StreamingText text={text ?? ''} isStreaming={status === 'streaming'}
      renderText={renderText} renderCitation={citation} /> : text && <div className="able-AgentMessage-plain">{text}</div>)}
    {attachments}
    {!!sources?.length && <AgentSources sources={sources} />}
    {status === 'stopped' && <div className="able-AgentMessage-note"><Icon name="stop" />{m.stopped}</div>}
    {status === 'queued' && <div className="able-AgentMessage-note">
      <Icon name={offline ? 'offline' : 'clock'} />{offline ? m.offline : m.queued}
      {onCancel && <Button variant="link" size="small" onPress={onCancel}>{m.cancel}</Button>}
    </div>}
    {failed && <div className="able-AgentMessage-note" data-error="">
      <Icon name="danger" />
      <span>{error ?? (role !== 'error' && m.failed)} {changed ? m.changed : m.unchanged}</span>
      {onRetry && <Button variant="outline" size="small" onPress={onRetry}>{m.retry}</Button>}
    </div>}
    {(actions || copy) && <div className="able-AgentMessage-actions">
      {copy && <Button variant="ghost" size="small" iconStart={<Icon name="copy" />}
        successLabel={m.copied} errorLabel={m.copyFailed} action={() => navigator.clipboard.writeText(text)}>{m.copy}</Button>}
      {actions}
    </div>}
  </article>;
}
