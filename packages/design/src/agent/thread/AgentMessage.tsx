'use client';

import { useCallback, type ComponentPropsWithRef, type ReactNode } from 'react';
import { useHover } from 'react-aria/useHover';
import { useFocusWithin } from 'react-aria/useFocusWithin';
import { useState } from 'react';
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
  onContinue?(): void;
  error?: string;
  changed?: boolean;
  onRetry?(): void;
  onCancel?(): void;
  renderText?: StreamingTextProps['renderText'];
  strings?: Strings<'agentThread'>;
}

/** One labelled turn. User text stays literal, including Markdown and references. */
export function AgentMessage({ role, author, time, dateTime, status = 'complete', text, sources, attachments, onContinue,
  error, changed, onRetry, onCancel, renderText, strings, children, className, ...rest }: AgentMessageProps) {
  const { name, offline } = useAgent();
  const { locale } = useLocale();
  const m = useMessages('agentThread', strings);
  const who = author ?? (role === 'user' ? m.you : role === 'notice' ? m.notice : name);
  const when = typeof time === 'number' ? new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(time) : time;
  const citation = useCallback((number: number) => {
    const source = sources?.[number - 1];
    return source && <AgentCitation number={number} source={source} />;
  }, [sources]);
  const failed = status === 'failed';
  const copy = text && role === 'agent';
  const { hoverProps, isHovered } = useHover({});
  const [inside, setInside] = useState(false);
  const { focusWithinProps } = useFocusWithin({ onFocusWithinChange: setInside });
  const stamp = <time dateTime={dateTime ?? (typeof time === 'number' ? new Date(time).toISOString() : time)}>{when}</time>;
  const content = children ?? (text && <span className="able-AgentMessage-plain">{text}</span>);
  const actions = (copy || failed) && <div className="able-AgentMessage-actions">
    {copy && <Button variant="ghost" size="small" iconOnly aria-label={m.copy} isDisabled={status === 'streaming'}
      successLabel={m.copied} errorLabel={m.copyFailed} action={() => navigator.clipboard.writeText(text)}><Icon name="copy" /></Button>}
    {failed && onRetry && <Button variant="ghost" iconOnly size="small" aria-label={m.retry} onPress={onRetry}><Icon name="retry" /></Button>}
  </div>;
  return <article {...hoverProps} {...focusWithinProps} data-actions={isHovered || inside || failed || undefined} aria-label={m.by(who, when)} aria-busy={status === 'streaming'} {...rest}
    data-role={role} data-status={status} className={cx('able-AgentMessage', className)}>
    {role === 'notice' ? <div>
      <span className="able-visually-hidden">{who} </span>{content} · {stamp}{actions}
    </div> : <div className="able-AgentMessage-by">
      <span>{who}</span>
      {stamp}
      {actions}
    </div>}
    {role === 'user' && content && <div className="able-AgentMessage-bubble">{content}</div>}
    {role === 'agent' && (children ?? <StreamingText text={text ?? ''} isStreaming={status === 'streaming'}
      renderText={renderText} renderCitation={citation} />)}
    {attachments}
    {!!sources?.length && <AgentSources sources={sources} />}
    {status === 'stopped' && <div className="able-AgentMessage-note"><Icon name="stop" />{m.stopped}</div>}
    {status === 'queued' && <div className="able-AgentMessage-note">
      <Icon name={offline ? 'offline' : 'clock'} />{offline ? m.offline : m.queued}
      {onCancel && <Button variant="link" size="small" onPress={onCancel}>{m.cancel}</Button>}
    </div>}
    {failed && <div className="able-AgentMessage-note" data-error="">
      <Icon name="danger" />
      <span>{error ?? m.failed} {changed ? m.changed : m.unchanged}</span>
    </div>}
    {status === 'declined' && <div className="able-AgentMessage-note">{m.declined(who)}</div>}
    {status === 'cut_off' && <div className="able-AgentMessage-note">{m.cut}
      {onContinue && <Button variant="outline" size="small" onPress={onContinue}>{m.continue}</Button>}
    </div>}
  </article>;
}
