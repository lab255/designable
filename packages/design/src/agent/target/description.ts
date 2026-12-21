import type { MessageCatalogue } from '../../react/messages/catalogue';
import type { AgentValue, ChangeRecord, TargetState } from '../core/types';
import { formatAgentValue } from '../diff/AgentDiff';

/** Share the spoken state and value comparison between field and row marks. */
export function targetDescription(record: ChangeRecord | undefined, label: string, machine: boolean,
  name: string, locale: string, m: MessageCatalogue['agentTarget']) {
  const state: TargetState = !record || record.status === 'undone' ? 'idle' :
    record.status === 'accepted' ? 'applying' : record.status;
  const word = state === 'suggested' && machine ? m.proposed :
    state === 'applied' ? m.by(name) : state === 'idle' || state === 'rejected' ? '' : m[state];
  const format = (value: AgentValue) => formatAgentValue(value, locale);
  const change = record?.change;
  const summary = change && (state === 'applied' ? m.changed(format(change.before), format(change.after), name)
    : m.describe(word, label, format(record?.current ?? change.before), format(change.after), name));
  return { state, word, summary };
}
