import type { MessageCatalogue } from '../../react/messages/catalogue';
import type { AgentValue, AskUserInput, TargetState } from '../core/types';
import type { AgentMark } from '../core/marks';
import { formatAgentValue } from '../diff/AgentDiff';

/** Share the spoken state and value comparison between field and row marks. */
export function targetDescription(record: AgentMark | undefined, label: string, machine: boolean,
  name: string, locale: string, m: MessageCatalogue['agentTarget']) {
  const state: TargetState = record?.state ?? 'idle';
  const { call, change, source, number } = record ?? {};
  const remote = call?.executes === 'remote';
  const elsewhere = remote && call.status !== 'failed' && (call.hold !== 'held' || call.status === 'done');
  const who = remote && call.source.kind === 'mcp' ? call.source.server :
    remote && call.source.kind === 'backend' ? call.source.name : call?.caller?.name ?? name;
  const word = elsewhere ? m.elsewhere : state === 'idle' ? '' : state === 'changed' && (machine || call?.caller)
    ? m.by(who) : m[state];
  const time = call?.endedAt == null ? '' : new Date(call.endedAt).toLocaleTimeString(locale, { timeStyle: 'short' });
  const format = (value: AgentValue) => formatAgentValue(value, locale);
  const title = state === 'proposed' && !elsewhere ? m.review(label) : m.badge(state === 'changed' ? m.changed : word, label);
  let summary = record ? [who, word, number && new Intl.NumberFormat(locale).format(number), source?.title].filter(Boolean).join(' · ') : undefined;
  if (state === 'question' && !remote) summary = m.asks(who, (call?.input as AskUserInput).question);
  else if (change) {
    const before = format(call?.current?.[change.target] ?? change.before);
    const after = format(change.after);
    summary = state === 'changed' && time ? m.updated(before, after, who, time)
      : state === 'preview' ? m.previewed(before, after, who)
      : m.describe(word, who, before, after);
  }
  return { state, word, summary, title, who, time };
}
