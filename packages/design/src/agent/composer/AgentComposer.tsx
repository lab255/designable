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
import { isWorking } from '../status/AgentStatus';

export interface AgentComposerProps extends Omit<ComponentPropsWithRef<'div'>, 'children'> {
  context?: AgentContextItem[];
  onContextChange?(context: AgentContextItem[]): void;
  placeholder?: string;
  accept?: string;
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

export function ComposerView({ draft, context, onContextChange, input, upload, prompts = [], isDisabled, accept,
  strings, placeholder, className, ref, onKeyDownCapture, ...rest }: AgentComposerProps & { draft: ReturnType<typeof useAgentDraft> }) {
  const { messages, run, send, stop, offline } = useAgent();
  const m = useMessages('agentComposer', strings);
  const { locale } = useLocale();
  const root = useRef<HTMLDivElement>(null);
  const summary = useId();
  const [invalid, setInvalid] = useState(false);
  const { machine, text, setText, promptsOnly, visible, remove, files, blocked, attachments } = draft;
  const working = isWorking(run);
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
  return <div {...rest} ref={useMergedRef(root, ref)} className={cx('able-AgentComposer', className)}
    onKeyDownCapture={keys} data-offline={offline || undefined}>
    {!!visible.length && <>
      <span hidden id={summary}>{m.summary(new Intl.ListFormat(locale).format(visible.map(item => item.label)))}</span>
      <TagGroup aria-label={m.context} onRemove={isDisabled ? undefined : ids => {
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
      {prompts.length ? <SuggestedPrompts prompts={prompts} context={visible} isDisabled={isDisabled} strings={strings} /> : m.unavailable}
      {working && <Button variant="outline" onPress={stop} iconStart={<Icon name="stop" />}>{m.stop}</Button>}
    </> : <>
      <TextArea aria-label={m.label} aria-describedby={visible.length ? summary : undefined} placeholder={placeholder ?? m.placeholder}
        minRows={1} maxRows={6} isDisabled={isDisabled} value={text} onChange={setText} />
      {invalid && <span role="status">{m.invalid}</span>}
      <div className="able-AgentComposer-controls">
        {!machine && <FileTrigger allowsMultiple acceptedFileTypes={types} onSelect={choose}>
          <Button iconOnly variant="ghost" aria-label={m.attach} isDisabled={isDisabled}><Icon name="attach" /></Button>
        </FileTrigger>}
        <Button variant={working ? 'outline' : 'solid'} tone={working ? 'neutral' : 'accent'}
          isDisabled={!working && !canSend} onPress={working ? stop : submit} iconStart={<Icon name={working ? 'stop' : 'send'} />}>
          <TextMorph reserve={[m.send, m.stop]}>{working ? m.stop : m.send}</TextMorph>
        </Button>
      </div>
    </>}
  </div>;
}
