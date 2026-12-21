'use client';

import { useMessages, type Strings } from '../../react';
import type { AgentCallRecord } from '../core/types';

export function Source({ call, strings }: { call: AgentCallRecord; strings?: Strings<'agentCall'> }) {
  const m = useMessages('agentCall', strings);
  const s = call.source;
  const label = s.kind === 'app' ? null : s.kind === 'mcp' ? m.mcp(s.server) : s.name;
  return label && <span className="able-AgentCall-source">{label}</span>;
}

export function raw(data: unknown) {
  if (typeof data === 'string') return data;
  try { return JSON.stringify(data, null, 2); } catch { return String(data); }
}
export function Parameters({ input }: { input: unknown }) {
  return input && typeof input === 'object' && !Array.isArray(input) ?
    <dl className="able-AgentCall-parameters">{Object.entries(input).map(([k, v]) =>
      <div key={k}><dt>{k}</dt><dd>{raw(v)}</dd></div>)}</dl> : <span>{raw(input)}</span>;
}
