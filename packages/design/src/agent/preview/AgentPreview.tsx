'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState, type ComponentPropsWithRef, type ReactNode } from 'react';
import { useLocale } from 'react-aria-components';
import { Button, cx, Inline, ListBoxItem, Segment, SegmentedControl, Select, Stack, Text, useKit, useMessages, type Strings } from '../../react';
import { ParametersForm } from '../call/ParametersForm';
import { useDecision } from '../call/useDecision';
import { RequestHeading } from '../dock/RequestHeading';
import { useAgent } from '../core/AgentProvider';
import type { AgentCallRecord, PresentOptionsInput } from '../core/types';
import { formatAgentValue } from '../diff/AgentDiff';

export interface AgentPreviewProps extends ComponentPropsWithRef<'div'> {
  call: AgentCallRecord;
  defaultOption?: string;
  strings?: Strings<'agentPreview'>;
}

// An edited target may leave every option at once. Keep the last comparison's
// space for the explanation, so the controls below it stay under the pointer.
function Evidence({ changed, children }: { changed: boolean; children: ReactNode }) {
  const node = useRef<HTMLDivElement>(null);
  const height = useRef(0);
  useLayoutEffect(() => {
    const area = node.current!;
    if (changed) {
      area.style.minBlockSize = height.current + 'px';
      return;
    }
    area.style.removeProperty('min-block-size');
    const measure = () => { height.current = area.getBoundingClientRect().height; };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(area);
    return () => observer.disconnect();
  }, [changed]);
  return <div ref={node}>{children}</div>;
}

/** Compare dry runs side by side. Arrow between the choices to preview one on the console. */
export function AgentPreview({ call, defaultOption, strings, className, ...rest }: AgentPreviewProps) {
  const { store, selectOption, canApplyOption, applyOption, dismiss } = useAgent();
  const { locale } = useLocale();
  const { purpose } = useKit();
  const m = useMessages('agentPreview', strings);
  const { dialog, submit } = useDecision();
  const [edit, setEdit] = useState(false);
  const [error, setError] = useState<string>();
  const id = useId();
  const initial = useRef(defaultOption);
  useEffect(() => { if (initial.current) selectOption(call.id, initial.current); }, [call.id, selectOption]);
  const input = call.input as PresentOptionsInput;
  const changes = call.options?.flatMap(o => o.changes) ?? [];
  const rows = new Map(changes.filter(ch => ch.before.value !== ch.after.value || ch.before.unit !== ch.after.unit)
    .map(ch => [ch.target, ch]));
  const original = useRef(new Set(changes.map(ch => ch.target)));
  if (!input || call.executes !== 'app' || call.tool !== 'present_options') return null;
  const removed = [...original.current].filter(key => !changes.some(ch => ch.target === key)).length;
  const option = input.options.find(o => o.id === call.optionId);
  const request = option?.calls.length === 1 ? option.calls[0] : undefined;
  const tool = request && store.tool(request.tool);
  const choices = [{ id: '', label: m.current }, ...input.options];
  const comparing = purpose !== 'marketing' && (rows.size > 0 || removed > 0);
  const useSelect = input.options.length > 4;
  function note(o: typeof choices[number]) {
    if (!comparing) return;
    const suggested = input.recommended === o.id;
    const summary = 'summary' in o && o.summary;
    if (suggested || summary) return <>{suggested && m.suggested}{suggested && summary && <br />}{summary}</>;
  }
  const select = (v: string) => { setError(undefined); selectOption(call.id, v || undefined); };
  const action = purpose === 'machine' ? m.review : m.apply;
  const hasAction = (o: typeof option) => o && (purpose === 'machine'
    ? o.calls.length === 1 && store.tool(o.calls[0]!.tool)?.risk === 'physical' && !!store.tool(o.calls[0]!.tool)?.handoff
    : o.calls.every(c => store.tool(c.tool)?.effect === 'write'));
  // Reserve the tallest refusal so arrowing between choices keeps the selector still.
  const checks = new Map(input.options.map(o => [o.id, call.status === 'awaiting' ? canApplyOption(call.id, o.id) : undefined]));
  const available = option && checks.get(option.id);
  const needsConsent = available === store.strings.consequential;
  const disabled = !hasAction(option) || (available !== true && !needsConsent);
  const reason = typeof available === 'string' ? available : error;
  const reasons = new Set([...checks.values(), error].filter((v): v is string => typeof v === 'string'));
  function apply(adjusted?: unknown) {
    if (!option || disabled) return;
    const consequences = option.calls.flatMap(c => {
      const t = store.tool(c.tool);
      return t?.risk === 'consequential' || t?.risk === 'irreversible' ?
        [t.consequence?.(adjusted === undefined ? c.input : adjusted) ?? t.title] : [];
    });
    setError(undefined);
    submit({
      calls: [call], optionId: option.id, label: action(option.label),
      consequence: consequences.join(' ') || (needsConsent ? store.strings.consequential : undefined),
      onRefuse: setError,
      commit: async confirmed => {
        if (await applyOption(call.id, option.id, undefined, { confirmed })) return;
        const issue = canApplyOption(call.id, option.id, { confirmed });
        setError(issue === true ? m.unavailable : issue);
      },
    });
  }
  function cell(key: string, choice: string) {
    const row = rows.get(key)!;
    const value = call.options?.find(item => item.id === choice)?.changes.find(ch => ch.target === key)?.after ?? row.before;
    return <td key={key + choice} data-current={chosen(choice)}
      data-different={value.value !== row.before.value || value.unit !== row.before.unit || undefined}>
      {formatAgentValue(value, locale)}</td>;
  }
  const chosen = (key: string) => key === (call.optionId ?? '') || undefined;
  const control = { 'aria-labelledby': id, value: call.optionId ?? '', isDisabled: edit };
  return <div {...rest} className={cx('able-AgentPreview', className)} data-agent-call={call.id}>
    <Stack gap="sm">
      <RequestHeading id={id}>{call.caller && call.caller.name + ' · '}{input.title}</RequestHeading>
      {useSelect ? <Select {...control} value={call.optionId ?? 0} onChange={key => select(key ? String(key) : '')}>
        {choices.map(o => <ListBoxItem key={o.id} id={o.id || 0} description={note(o)}>{o.label}</ListBoxItem>)}
      </Select> : <SegmentedControl {...control} fullWidth size="small" onChange={select}>
        {choices.map(o => {
          const detail = note(o);
          return <Segment key={o.id} value={o.id} aria-description={input.recommended === o.id ? m.suggested : undefined}>
            {o.label}{detail && <span className="able-AgentPreview-note" aria-hidden>{detail}</span>}
          </Segment>;
        })}
      </SegmentedControl>}
      {(purpose !== 'marketing' || removed > 0) && <Evidence changed={removed > 0}>
        {comparing && rows.size > 0 && <>
          <table aria-labelledby={id} data-columns={rows.size <= 2 ? choices.length : undefined}>
            <thead><tr><th scope="col">{m.value}</th>{choices.map(o =>
              <th scope="col" key={o.id} data-current={chosen(o.id)}>{o.label}</th>)}</tr></thead>
            <tbody>{Array.from(rows, ([key, row]) => <tr key={key}>
              <th scope="row">{row.label}</th>
              {choices.map(o => cell(key, o.id))}
            </tr>)}</tbody>
          </table>
          {rows.size <= 2 && <table aria-labelledby={id} data-transposed={choices.length}>
            <thead><tr><th scope="col">{m.value}</th>{Array.from(rows, ([key, row]) =>
              <th scope="col" key={key}>{row.label}</th>)}</tr></thead>
            <tbody>{choices.map(o => <tr key={o.id} data-current={chosen(o.id)}>
              <th scope="row">{o.label}</th>
              {Array.from(rows.keys(), key => cell(key, o.id))}
            </tr>)}</tbody>
          </table>}
        </>}
        {removed > 0 && <Text role="callout">{m.changed(removed.toLocaleString(locale))} {reason}</Text>}
      </Evidence>}
      {input.options.map(o => (o.summary || o.id === input.recommended) && <Text key={o.id} aria-hidden={comparing && useSelect || undefined} className={comparing ? 'able-visually-hidden' : undefined} role="footnote" tone="secondary">
        {o.label}{o.id === input.recommended && ' · ' + m.suggested}{o.summary && ' · ' + o.summary}
      </Text>)}
      {!removed && reasons.size > 0 && <Text role="callout" className="able-AgentPreview-label">
        {Array.from(reasons, message => <span key={message} aria-hidden={message !== reason}>{message}</span>)}
      </Text>}
      {edit && option && request && tool ? <ParametersForm input={request.input} schema={tool.input}
        label={action(option.label)} disabled={disabled} save={apply} preview={v => store.previewOption(call.id, option.id, v)}
        cancel={async () => { await store.previewOption(call.id, option.id, request.input); setEdit(false); }} /> :
        <Inline className="able-AgentDock-actions">
          {input.options.some(hasAction) && <Button size="small" variant="solid" tone="accent" isDisabled={disabled} onPress={() => apply()}>
            <span className="able-AgentPreview-label">
              <span aria-hidden={!!option}>{purpose === 'machine' ? m.review(m.current) : m.apply('').trim()}</span>
              {input.options.map(o => <span key={o.id} aria-hidden={o !== option}>{action(o.label)}</span>)}
            </span>
          </Button>}
          {purpose !== 'machine' && <Button variant="outline" size="small" isDisabled={!tool || !hasAction(option) || (removed > 0 && disabled)} onPress={() => { setError(undefined); setEdit(true); }}>{m.adjust}</Button>}
          <Button variant="ghost" size="small" onPress={() => dismiss(call.id)}>{m.dismiss}</Button>
        </Inline>}
    </Stack>{dialog}
  </div>;
}
