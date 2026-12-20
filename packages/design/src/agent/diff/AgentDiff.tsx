'use client';

import { useState, type ComponentPropsWithRef } from 'react';
import { useLocale } from 'react-aria-components';
import { Button } from '../../react/button/Button';
import { Icon } from '../../react/icon/Icon';
import { useMessages } from '../../react/messages/Messages';
import type { Strings } from '../../react/messages/catalogue';
import { cx } from '../../react/shared';
import { sharedRun, TextMorph } from '../../react/text-morph/TextMorph';
import type { AgentChange, AgentValue } from '../core/types';

export function formatAgentValue({ display, value, precision, unit }: AgentValue, locale: string) {
  if (display != null) return display;
  const text = typeof value === 'number' ? new Intl.NumberFormat(locale, {
    minimumFractionDigits: precision, maximumFractionDigits: precision ?? 20,
  }).format(value) : String(value ?? '—');
  return unit ? text + ' ' + unit : text;
}

export interface AgentDiffProps extends ComponentPropsWithRef<'span'> {
  before: AgentValue;
  after: AgentValue;
  applied?: boolean;
  delta?: boolean;
  limits?: AgentChange['limits'];
  strings?: Strings<'agentTarget'>;
}

// Keep unchanged words plain. Bound the table for pasted documents.
function words(a: string, b: string) {
  if (a.length + b.length < 80 && (!sharedRun(a, b).shared.includes(' ') || a.split(/\s+/).length < 3)) return;
  const left = a.split(/(\s+)/), right = b.split(/(\s+)/);
  if (left.length * right.length > 40000) return;
  const table = Array.from({ length: left.length + 1 }, () => new Uint16Array(right.length + 1));
  for (let i = left.length - 1; i >= 0; i--) for (let j = right.length - 1; j >= 0; j--)
    table[i]![j] = left[i] === right[j] ? 1 + table[i + 1]![j + 1]! : Math.max(table[i + 1]![j]!, table[i]![j + 1]!);
  const parts = [];
  let i = 0, j = 0, old = '', next = '';
  const flush = () => {
    if (old || next) parts.push(<span key={parts.length}>{old && <del>{old}</del>}{old && next && <Arrow />}{next && <ins>{next}</ins>}</span>);
    old = next = '';
  };
  while (i < left.length || j < right.length) {
    if (left[i] === right[j]) { flush(); parts.push(left[i++]); j++; }
    else if (j === right.length || (i < left.length && table[i + 1]![j]! >= table[i]![j + 1]!)) old += left[i++];
    else next += right[j++];
  }
  flush();
  return parts;
}
function Arrow() { return <Icon className="able-AgentDiff-arrow" name="arrow-right" size="small" />; }

/** Compare values in the reader’s locale. Pass display for a fully formatted value, including its units. */
export function AgentDiff({ before, after, delta, limits, applied, strings, className, ...props }: AgentDiffProps) {
  const { locale } = useLocale();
  const m = useMessages('agentTarget', strings);
  const [expanded, setExpanded] = useState(false);
  const a = formatAgentValue(before, locale), b = formatAgentValue(after, locale);
  const long = a.length + b.length > 80;
  const text = typeof before.value === 'string' && typeof after.value === 'string' && words(a, b);
  const difference = typeof before.value === 'number' && typeof after.value === 'number' && before.unit === after.unit
    ? after.value - before.value : 0;
  const unit = (v: AgentValue) => !v.display && v.unit ? <>{formatAgentValue({ ...v, unit: undefined }, locale)} <small>{v.unit}</small></> : formatAgentValue(v, locale);
  const change = <><del><span className="able-visually-hidden">{applied ? m.was : m.current} </span>{unit(before)}</del>
    <Arrow /><ins><span className="able-visually-hidden">{applied ? m.now : m.suggestedValue} </span>{unit(after)}</ins></>;
  return <span {...props} className={cx('able-AgentDiff', className)}>
    <span className="able-AgentDiff-values" data-clamp={long && !expanded || undefined}>
      {text ? <><span className="able-visually-hidden">{change}</span><span aria-hidden>{text}</span></> : change}
    </span>
    {long && <Button size="small" variant="link" aria-expanded={expanded} onPress={() => setExpanded(!expanded)}><TextMorph reserve={[m.less, m.more]}>{expanded ? m.less : m.more}</TextMorph></Button>}
    {delta && difference !== 0 && <span className="able-AgentDiff-note">
      {(difference < 0 ? m.lower : m.higher)(formatAgentValue({ value: Math.abs(difference), precision: after.precision, unit: after.unit }, locale))}
    </span>}
    {limits && <span className="able-AgentDiff-note">{m.limits(limits.low.toLocaleString(locale) + '–' + limits.high.toLocaleString(locale) + ' ' + limits.unit)}</span>}
  </span>;
}
