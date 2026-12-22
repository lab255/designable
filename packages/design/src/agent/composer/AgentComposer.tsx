'use client';

import { useId, useRef, useState, type ComponentPropsWithRef, type KeyboardEvent } from 'react';
import { FileTrigger, useLocale } from 'react-aria-components';
import {
  Button, cx, Icon, ProgressCircle, Tag, TagGroup, TextArea, TextMorph, useFileUpload, useKit, useMessages,
  type Strings, type UseFileUploadOptions,
} from '../../react';
import { useMergedRef } from '../../react/useMergedRef';
import { useAgent } from '../core/AgentProvider';
import type { AgentContextItem } from '../core/types';
import { SuggestedPrompts, type SuggestedPrompt } from '../prompts/SuggestedPrompts';
import { active, requests } from '../call/requests';
import { AgentModeSwitch } from '../mode/AgentModeSwitch';
import type { AgentSession, AskUserInput } from '../core/types';

export interface AgentComposerProps extends Omit<ComponentPropsWithRef<'div'>, 'children'> {
  context?: AgentContextItem[];
  onContextChange?(context: AgentContextItem[]): void;
  placeholder?: string;
  accept?: string;
  session?: AgentSession;
  /** Optional host upload. Without it, files travel in the message context. */
  upload?: UseFileUploadOptions['upload'];
  input?: 'text' | 'prompts';
  prompts?: readonly SuggestedPrompt[];
  isDisabled?: boolean;
  strings?: Strings<'agentComposer'>;
}

// Owned above the sheet so peeking at the console keeps unsent text and active uploads.
export function useAgentDraft({ context = [], onContextChange, upload, input }: AgentComposerProps) {
  const [text, setText] = useState('');
  const [removed, setRemoved] = useState<string[]>([]);
  const machine = useKit().purpose === 'machine';
  const promptsOnly = (input ?? (machine ? 'prompts' : 'text')) === 'prompts';
  const files = useFileUpload({ upload: upload ?? (async () => {}) });
  const attachments = machine || promptsOnly ? [] : files.files;
  const items = context.filter(item => (!machine || !item.file) && (onContextChange || !removed.includes(item.id)));
  const visible = [...items, ...attachments.map(({ id, name, file }) => ({ id, label: name, file }))];
  function remove(ids: Set<React.Key>) {
    for (const file of attachments) if (ids.has(file.id)) files.onRemove(file.id);
    const next = items.filter(item => !ids.has(item.id));
    if (next.length === items.length) return;
    if (onContextChange) onContextChange(next);
    else setRemoved(previous => [...previous, ...items.filter(item => ids.has(item.id)).map(item => item.id)]);
  }
  return { text, setText, machine, promptsOnly, files, visible, remove, attachments,
    blocked: attachments.some(file => file.status !== 'done') };
}

/** Write while a reply is coming in. Enter queues a turn, Shift+Enter adds a line and Escape stops. */
export function AgentComposer(props: AgentComposerProps) {
  const draft = useAgentDraft(props);
  return <ComposerView {...props} draft={draft} />;
}

export function ComposerView({ draft, session, context, onContextChange, input, upload, prompts = [], isDisabled, accept,
  strings, placeholder, className, ref, onKeyDownCapture, ...rest }: AgentComposerProps & { draft: ReturnType<typeof useAgentDraft> }) {
  const state = useAgent();
  const { messages, status, send, stop, offline, mode, name } = state;
  const current = session ?? state.session;
  const modes = useMessages('agentMode');
  const sessions = useMessages('agentSession');
  const request = requests(state).find(batch => batch[0]?.sessionId === current.id)?.[0];
  const question = request?.executes === 'app' && request.tool === 'ask_user' ? request.input as AskUserInput : undefined;
  const last = state.calls.findLast(c => c.sessionId === current.id);
  const denied = last?.status === 'denied' && last.decidedBy === 'person' && last.runId === current.runId;
  const m = useMessages('agentComposer', strings);
  const { locale } = useLocale();
  const root = useRef<HTMLDivElement>(null);
  const summary = useId();
  const [invalid, setInvalid] = useState(false);
  const { machine, text, setText, promptsOnly, visible, remove, files, blocked, attachments } = draft;
  const working = active(status) && status !== 'waiting' && !request;
  const showStop = working || (active(status) && (promptsOnly || !text.trim()));
  const merged = useMergedRef(root, ref);
  const hint = question && question.kind !== 'form' && question.allowOther !== false ? m.other :
    request ? m.redirect(name) : denied ? m.why(name) : placeholder ?? m.placeholder;
  const canSend = !isDisabled && !blocked && !!text.trim();
  const types = accept?.split(',').map(t => t.trim().toLowerCase()).filter(Boolean);
  function choose(list: FileList | null) {
    const chosen = Array.from(list ?? []);
    const valid = chosen.filter(file => !types?.length || types.some(type =>
      type.startsWith('.') ? file.name.toLowerCase().endsWith(type) :
      type.endsWith('/*') ? file.type.startsWith(type.slice(0, -1)) : type === file.type));
    setInvalid(valid.length !== chosen.length);
    if (valid.length) files.onSelect(valid);
  }
  function submit() {
    if (!canSend) return;
    void send(text.trim(), visible);
    setText('');
    for (const file of attachments) files.onRemove(file.id);
    setInvalid(false);
    root.current?.querySelector('textarea')?.focus();
  }
  function keys(event: KeyboardEvent<HTMLDivElement>) {
    onKeyDownCapture?.(event);
    if (event.defaultPrevented || event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === 'Escape' && working) {
      event.preventDefault();
      event.stopPropagation();
      stop();
      return;
    }
    if (!(event.target instanceof HTMLTextAreaElement) || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      if (!event.repeat) submit();
    } else if (!text && event.key === 'Backspace' && visible.length) {
      event.preventDefault();
      const tags = root.current?.querySelectorAll<HTMLElement>('.able-Tag');
      tags?.[tags.length - 1]?.focus();
    } else if (!text && event.key === 'ArrowUp') {
      event.preventDefault();
      setText(messages.findLast(item => item.role === 'user')?.text ?? '');
    }
  }
  return <div {...rest} ref={merged} className={cx('able-AgentComposer', className)}
    onKeyDownCapture={current.caller ? undefined : keys} data-offline={offline || undefined}>
    {current.caller && <div className="able-AgentComposer-driven">{sessions.driven(current.caller.name)}</div>}
    <div className="able-AgentComposer-local" inert={!!current.caller} aria-hidden={!!current.caller || undefined}>
      <span hidden id={summary}>{[m.mode(modes[mode]), visible.length && m.summary(new Intl.ListFormat(locale).format(visible.map(item => item.label))),
        question?.question ?? (request && hint)].filter(Boolean).join('. ')}</span>
      {!!visible.length && <>
        <TagGroup aria-label={m.context(name)} onRemove={isDisabled ? undefined : ids => {
          remove(ids);
          if (ids.size === visible.length) root.current?.querySelector('textarea')?.focus();
        }}>
          {visible.map(item => {
            const file = attachments.find(f => f.id === item.id);
            const failed = file?.status === 'error';
            return <Tag key={item.id} id={item.id} textValue={item.label} data-failed={failed || undefined}>
              {file?.status === 'uploading' && <ProgressCircle size="small" aria-label={m.uploading(item.label)} value={file.progress} />}
              {failed && <Icon name="danger" size="small" />}
              <span>{item.label}{failed && ' · ' + (file.error || m.failed)}</span>
            </Tag>;
          })}
        </TagGroup>
        {attachments.filter(f => f.status === 'error').map(f =>
          <Button key={f.id} variant="link" size="small" isDisabled={isDisabled} onPress={() => files.onRetry(f.id)}>{m.retry(f.name)}</Button>)}
      </>}
      {promptsOnly ? <>
        {prompts.length > 0 && <SuggestedPrompts prompts={prompts} context={visible} isDisabled={isDisabled || !!request} strings={strings} />}
        <div className="able-AgentComposer-controls">
          <AgentModeSwitch />
          <Button size="small" variant="outline" data-reserved={!showStop || undefined} onPress={stop} iconStart={<Icon name="stop" />}>{m.stop}</Button>
        </div>
      </> : <>
        <TextArea aria-label={question?.kind === 'text' ? question.question : m.label(name)} aria-describedby={summary} placeholder={hint}
          minRows={1} maxRows={6} isDisabled={isDisabled} value={text} onChange={setText} />
        {invalid && <span role="status">{m.invalid}</span>}
        <div className="able-AgentComposer-controls">
          {!machine && <FileTrigger allowsMultiple acceptedFileTypes={types} onSelect={choose}>
            <Button size="small" iconOnly variant="ghost" aria-label={m.attach} isDisabled={isDisabled}><Icon name="attach" /></Button>
          </FileTrigger>}
          <AgentModeSwitch />
          <Button size="small" variant={showStop || request ? 'outline' : 'solid'} tone={showStop ? 'neutral' : 'accent'}
            isDisabled={!showStop && !canSend} onPress={showStop ? stop : submit} iconStart={<Icon name={showStop ? 'stop' : 'send'} />}>
            <TextMorph reserve={[m.send, m.stop]}>{showStop ? m.stop : m.send}</TextMorph>
          </Button>
        </div>
      </>}
    </div>
  </div>;
}
