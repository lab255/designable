'use client';

import { useRef, type ComponentPropsWithRef } from 'react';
import { Button, cx, Inline, Stack, Text, useMessages, type Strings } from '../../react';
import { useAgent } from '../core/AgentProvider';
import { useModeDetails } from './AgentModeSwitch';

export interface AgentPermissionsProps extends ComponentPropsWithRef<'div'> {
  strings?: Strings<'agentPermissions'>;
}

/** Inspect and revoke remembered decisions. Remote servers may execute before the app receives a result. */
export function AgentPermissions({ strings, className, ...rest }: AgentPermissionsProps) {
  const { mode, name, calls, grants, revoke, revokeAll, store, tools } = useAgent();
  const m = useMessages('agentPermissions', strings);
  const modes = useMessages('agentMode');
  const details = useModeDetails();
  const heading = useRef<HTMLHeadingElement>(null);
  const servers = [...new Set(calls.flatMap(c => c.executes === 'remote' && c.source.kind === 'mcp' &&
    c.status === 'done' && c.decidedBy !== 'person' ? [c.source.server] : []))];
  const writes = tools.filter(t => t.effect === 'write');
  return <div {...rest} className={cx('able-AgentPermissions', className)}>
    <Stack>
      <Text as="h2" ref={heading} tabIndex={-1} role="footnote" tone="secondary">{m.label}</Text>
      <div>{modes[mode]} · {details[mode]}</div>
      <Text role="footnote" tone="secondary">{m.runs}</Text>
      {!servers.length && !grants.length && mode !== 'auto' && m.none}
      {grants.map(g => <Inline justify="between" key={g.id}>
        <span>{[store.tool(g.tool)?.title ?? g.tool, g.scope, g.caller ?? name,
          g.caller ? m.session : m[g.duration]].filter(Boolean).join(' · ')}</span>
        <Button variant="outline" size="small" onPress={() => { heading.current?.focus(); revoke(g.id); }}>{m.revoke}</Button>
      </Inline>)}
      {servers.map(server => <span key={server}>{server}</span>)}
      {mode === 'auto' && details.auto}
      {(['asks', 'handoff'] as const).map(key => {
        const items = writes.filter(t => key === 'asks' ? t.risk === 'consequential' :
          t.risk === 'physical' || t.risk === 'irreversible');
        return items.length > 0 && <Stack key={key} gap="xs">
          <Text role="footnote" tone="secondary">{m[key]}</Text>{items.map(t => <span key={t.name}>{t.title}</span>)}
        </Stack>;
      })}
      {!!grants.length && <Button variant="outline" onPress={() => { heading.current?.focus(); revokeAll(); }}>{m.all}</Button>}
    </Stack>
  </div>;
}
