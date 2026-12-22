'use client';

import { useRef, useState } from 'react';
import { Button, Inline, ListBoxItem, Select, Stack, Switch, TextField, useMessages } from '../../react';
import type { JsonSchema } from '../core/types';
import { validates } from '../core/schema';

function Field({ schema, value, label, required, change }: {
  schema: JsonSchema; value: unknown; label: string; required?: boolean; change(v: unknown): void;
}) {
  const props = { label: schema.title ?? label, isRequired: required, description: schema.description };
  if (schema.enum) return <Select {...props} value={JSON.stringify(value) ?? null}
    onChange={key => key != null && change(JSON.parse(String(key)))}>
    {schema.enum.map(v => <ListBoxItem key={JSON.stringify(v)} id={JSON.stringify(v)}>{String(v)}</ListBoxItem>)}
  </Select>;
  if (schema.type === 'boolean') return <Switch isSelected={value === true} onChange={change}
    description={props.description}>{props.label}</Switch>;
  if (schema.type === 'object' && schema.properties) {
    const current = value as Record<string, unknown> | undefined;
    return <Stack>{Object.entries(schema.properties).map(([key, child]) =>
      <Field key={key} schema={child} label={key} required={schema.required?.includes(key)}
        value={current?.[key]} change={v => {
          const next = { ...current, [key]: v };
          if (v === undefined) delete next[key];
          change(next);
        }} />)}</Stack>;
  }
  const numeric = schema.type === 'number' || schema.type === 'integer';
  const json = typeof schema.type !== 'string' || schema.type === 'null' || schema.type === 'array' || schema.type === 'object';
  return <TextField {...props} defaultValue={json ? JSON.stringify(value) ?? '' : String(value ?? '')}
    rows={json ? 3 : undefined} inputMode={numeric ? 'decimal' : undefined} onChange={s => {
      if (!required && !s) return change(undefined);
      if (json) {
        try { return change(JSON.parse(s)); } catch { return change(NaN); }
      }
      change(numeric ? s.trim() ? Number(s) : NaN : s);
    }} />;
}

/** Serialise dry runs. Slow responses must never leave Save pointing at an earlier edit. */
export function ParametersForm({ schema, input, preview, save, cancel, label, disabled }: {
  schema: JsonSchema; input: unknown; preview(v: unknown): Promise<boolean>;
  save(v: unknown): void; cancel(): void; label: string; disabled?: boolean;
}) {
  const m = useMessages('agentCall');
  const core = useMessages('agentCore');
  const [draft, setDraft] = useState<unknown>(input);
  const [state, setState] = useState<'valid' | 'invalid' | 'busy'>('valid');
  const queue = useRef(Promise.resolve());
  const version = useRef(0);
  function change(v: unknown) {
    const n = ++version.current;
    setDraft(v);
    if (!validates(schema, v)) return setState('invalid');
    setState('busy');
    queue.current = queue.current.then(async () => {
      if (n !== version.current) return;
      const valid = await preview(v).catch(() => false);
      if (n === version.current) setState(valid ? 'valid' : 'invalid');
    });
  }
  return <Stack>
    <Field schema={schema} label={m.parameters} value={draft} required change={change} />
    <Inline className="able-AgentDock-actions"><Button variant="solid" tone="accent" isDisabled={disabled || state !== 'valid'} onPress={() => save(draft)}>{label}</Button>
      <Button variant="ghost" isDisabled={state === 'busy'} onPress={cancel}>{m.cancel}</Button></Inline>
    {state === 'invalid' && <span role="alert">{core.invalid}</span>}
  </Stack>;
}
