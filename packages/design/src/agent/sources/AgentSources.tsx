'use client';

import { useState, type ComponentPropsWithRef } from 'react';
import { useLocale } from 'react-aria-components';
import { Button, ButtonLink, cx, Icon, useMessages, type Strings } from '../../react';
import { useAgent } from '../core/AgentProvider';
import type { AgentSource, RevealResult } from '../core/types';
import { safeLink } from '../streaming/markdown';

export interface AgentSourcesProps extends ComponentPropsWithRef<'ul'> {
  sources: readonly AgentSource[];
  strings?: Strings<'agentSources'>;
}

export interface AgentCitationProps extends ComponentPropsWithRef<'span'> {
  source: AgentSource;
  number: number;
  strings?: Strings<'agentSources'>;
}

/** An inline numbered reference. Console sources use the same reveal path as Show on a change. */
export function AgentCitation({ source, number, strings, className, ...rest }: AgentCitationProps) {
  return <span {...rest} className={cx('able-AgentCitation', className)}>
    <SourceAction source={source} number={number} strings={strings} inline />
  </span>;
}

function SourceAction({ source, number, strings, inline }: Pick<AgentCitationProps, 'source' | 'number' | 'strings'> & { inline?: boolean }) {
  const { show } = useAgent();
  const { locale } = useLocale();
  const m = useMessages('agentSources', strings);
  const [failure, setFailure] = useState<Exclude<RevealResult, { status: 'shown' }>>();
  const index = number.toLocaleString(locale);
  const name = m.source(index, source.title);
  const variant = inline ? 'soft' : 'link';
  async function reveal() {
    const result = await show(source.target!);
    setFailure(result.status === 'shown' ? undefined : result);
  }
  if (source.target) return <>
    <Button variant={variant} size="small" aria-label={inline ? name : m.show + ' · ' + name}
      iconStart={!inline && <Icon name="locate" />} onPress={() => void reveal()}>{inline ? index : m.show}</Button>
    {failure && <span role="status">{failure.reason}
      {failure.status === 'hidden' && <Button size="small" variant="link" onPress={() => {
        failure.unhide();
        void reveal();
      }}>{m.unhide}</Button>}
    </span>}
  </>;
  if (source.href && safeLink(source.href)) return <ButtonLink variant={variant} size="small"
    href={source.href} target="_blank" rel="noopener noreferrer" aria-label={m.external(name)}
    iconEnd={!inline && <Icon name="external" />}>{inline ? index : source.title}</ButtonLink>;
  return inline ? <span>{'[' + index + ']'}</span> : source.title;
}

const glyph = { chart: 'chart', record: 'grid', page: 'globe', document: 'file', external: 'external' } as const;

/** Evidence in citation order, with console targets and explicitly labelled new-tab links. */
export function AgentSources({ sources, strings, className, ...rest }: AgentSourcesProps) {
  const m = useMessages('agentSources', strings);
  const { locale } = useLocale();
  return <ul role="list" aria-label={m.label} {...rest} className={cx('able-AgentSources', className)}>
    {sources.map((source, index) => <li key={source.id}>
      <span>{(index + 1).toLocaleString(locale)}</span>
      <div>
        {source.target ? source.title : <SourceAction source={source} number={index + 1} strings={strings} />}
        <Icon name={glyph[source.kind]} size="small" />
        {source.detail && <div className="able-AgentSources-detail">{source.detail}</div>}
      </div>
      {source.target && <SourceAction source={source} number={index + 1} strings={strings} />}
    </li>)}
  </ul>;
}
