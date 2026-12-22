'use client';

import { useId, useState, type ComponentPropsWithRef } from 'react';
import {
  Button, Checkbox, CheckboxGroup, cx, DateField, Form, Inline, ListBoxItem, NumberField, Select,
  Stack, Switch, Text, TextField, useKit, useMessages, type Strings,
} from '../../react';
import { RequestHeading } from '../dock/RequestHeading';
import { useAgent } from '../core/AgentProvider';
import type { AgentAnswer, AgentCallRecord, AskUserInput } from '../core/types';

export interface AgentQuestionProps extends ComponentPropsWithRef<'div'> {
  call: AgentCallRecord;
  onAnswer?(answer: AgentAnswer): void;
  strings?: Strings<'agentQuestion'>;
}

/** A blocking question. Text answers use the composer, or an inline field for an external caller. */
export function AgentQuestion({ call, onAnswer, strings, className, ...rest }: AgentQuestionProps) {
  const { answer, dismiss, selectOption, store } = useAgent();
  const m = useMessages('agentQuestion', strings);
  const dock = useMessages('agentDock');
  const machine = useKit().purpose === 'machine';
  const [selected, setSelected] = useState<string[]>([]);
  const [invalid, setInvalid] = useState(false);
  const [other, setOther] = useState('');
  const id = useId();
  const form = useId();
  const q = call.input as AskUserInput;
  if (!q || call.executes !== 'app' || call.tool !== 'ask_user' || call.status !== 'awaiting') return null;
  if (machine && q.kind !== 'choice') return null;
  function send(v: AgentAnswer) {
    if (onAnswer) onAnswer(v);
    else setInvalid(!answer(call.id, v));
  }
  const free = !machine && (q.kind === 'text' || q.kind !== 'form' && q.allowOther !== false);
  function point(option: NonNullable<AskUserInput['options']>[number]) {
    if (!option.preview) return {};
    const enter = () => selectOption(call.id, option.id);
    const leave = () => { if (store.call(call.id)?.optionId === option.id) selectOption(call.id); };
    return { onFocus: enter, onBlur: leave, onHoverStart: enter, onHoverEnd: leave };
  }
  return <div {...rest} className={cx('able-AgentQuestion', className)} data-agent-call={call.id} role="group" aria-labelledby={id}>
    <Stack gap="sm" onChangeCapture={() => setInvalid(false)}>
      <RequestHeading id={id}>
        {call.caller ? dock.asks(call.caller.name, q.question) : q.question}
      </RequestHeading>
      {q.context && <Text role="callout" tone="secondary">{q.context}</Text>}
      {q.kind === 'choice' && <Stack className="able-AgentQuestion-choices" gap="xs">{q.options?.map(o =>
        <Button key={o.id} variant="outline" {...point(o)} onPress={() => send(o.id)}>
          <span>{o.label}{o.detail && <Text as="span" role="footnote" tone="secondary">{o.detail}</Text>}</span>
        </Button>)}</Stack>}
      {q.kind === 'multi' && <CheckboxGroup aria-labelledby={id} value={selected} onChange={setSelected}>
        {q.options?.map(o => <Checkbox key={o.id} value={o.id} description={o.detail} {...point(o)}>{o.label}</Checkbox>)}
      </CheckboxGroup>}
      {q.kind === 'form' && <Form id={form} onSubmit={event => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const values: Record<string, string | number | boolean> = Object.create(null);
        for (const field of q.fields ?? []) {
          const value = data.get(field.id);
          if (field.type === 'switch') values[field.id] = data.has(field.id);
          else if (typeof value === 'string' && value) values[field.id] = field.type === 'number' ? Number(value) : value;
        }
        send(values);
      }}>
        {q.fields?.map(f => {
          const props = { label: f.label, name: f.id, isRequired: f.required };
          if (f.type === 'switch') return <Switch key={f.id} name={f.id}>{f.label}</Switch>;
          if (f.type === 'number') return <NumberField key={f.id} {...props} />;
          if (f.type === 'date') return <DateField key={f.id} {...props} />;
          if (f.type === 'select') return <Select key={f.id} {...props}>
            {f.options?.map(o => <ListBoxItem id={o} key={o}>{o}</ListBoxItem>)}
          </Select>;
          return <TextField key={f.id} {...props} />;
        })}
      </Form>}
      {free && call.caller && <Form className="able-AgentQuestion-other" onSubmit={e => { e.preventDefault(); if (other.trim()) send(other.trim()); }}>
        <TextField size="small" label={q.kind === 'text' ? q.question : m.other} value={other} onChange={setOther} />
        <Button type="submit" variant="outline" isDisabled={!other.trim()}>{m.answer}</Button>
      </Form>}
      <Inline className="able-AgentDock-actions">
        {q.kind === 'multi' && <Button size="small" variant="solid" tone="accent" onPress={() => send(selected)}>{m.next}</Button>}
        {q.kind === 'form' && <Button size="small" type="submit" form={form} variant="solid" tone="accent">{m.next}</Button>}
        {q.kind === 'text' && !call.caller && <Text role="callout">{m.type}</Text>}
        <Button size="small" variant="ghost" onPress={() => dismiss(call.id)}>{m.skip}</Button>
      </Inline>
      {invalid && <div role="alert"><Text role="callout" tone="danger">{m.invalid}</Text></div>}
    </Stack>
  </div>;
}
