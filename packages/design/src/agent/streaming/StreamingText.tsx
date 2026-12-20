'use client';

import { Fragment, memo, useEffect, useRef, useState, type ComponentPropsWithRef, type ReactNode } from 'react';
import { cx, Link } from '../../react';
import { blocks, safeLink } from './markdown';

export interface StreamingTextProps extends Omit<ComponentPropsWithRef<'div'>, 'children'> {
  text: string;
  isStreaming: boolean;
  onComplete?(): void;
  /** Replace the built-in Markdown subset with your own renderer. */
  renderText?(text: string, streaming: boolean): ReactNode;
  /** Render a one-based [1] reference in the reply. */
  renderCitation?(number: number): ReactNode;
}

// Each Markdown text run has at most one temporary inline span. A new delta
// settles the preceding one immediately, even when its animation is mid-flight.
const GrowingText = memo(function GrowingText({ text }: { text: string }) {
  const [run, setRun] = useState({ text, settled: text.length });
  if (run.text !== text) {
    setRun({ text, settled: text.startsWith(run.text) ? run.text.length : text.length });
    return null;
  }
  if (run.settled === text.length) return text;
  return <>{text.slice(0, run.settled)}<span key={run.settled} className="able-StreamingText-arrival"
    onAnimationEnd={() => setRun({ text, settled: text.length })}>{text.slice(run.settled)}</span></>;
});

function words(text: string, animate: boolean) {
  return animate ? <GrowingText text={text} /> : text;
}

function inline(text: string, animate: boolean, citation: StreamingTextProps['renderCitation']) {
  // Emphasis needs text against its markers, and underscores never split a word (snake_case stays literal).
  const tokens = /`([^`]+)`|\*\*([^*]+)\*\*|\*(?!\s)([^*]+)(?<!\s)\*|(?<![\p{L}\p{N}_])_(?!\s)([^_]+)(?<!\s)_(?![\p{L}\p{N}_])|!?\[([^\]\n[]+)\]\(([^()\s]+)\)|\[(\d+)\]/gu;
  const result: ReactNode[] = [];
  let from = 0;
  for (const match of text.matchAll(tokens)) {
    const [raw, code, bold, star, underscore, title, url, number] = match;
    result.push(<Fragment key={'a' + from}>{words(text.slice(from, match.index), animate)}</Fragment>);
    const body = code ? <code>{words(code, animate)}</code> :
      bold ? <strong>{words(bold, animate)}</strong> :
      star || underscore ? <em>{words(star || underscore!, animate)}</em> :
      title && url && !raw.startsWith('!') && safeLink(url) ?
        <Link href={url} rel="noopener noreferrer">{words(title, animate)}</Link> :
      number ? citation?.(Number(number)) ?? raw : raw;
    result.push(<Fragment key={match.index}>{body}</Fragment>);
    from = match.index + raw.length;
  }
  result.push(<Fragment key={'a' + from}>{words(text.slice(from), animate)}</Fragment>);
  return result;
}

// Keep finished blocks mounted while only the last one grows.
const Block = memo(function Block({ text, animate, citation }: {
  text: string; animate: boolean; citation?: StreamingTextProps['renderCitation'];
}) {
  const lines = text.split('\n');
  const nodes: ReactNode[] = [];
  const list = /^([-*]|\d+\.)\s+/;
  for (let i = 0; i < lines.length;) {
    const start = i;
    if (lines[i]!.startsWith('```')) {
      i++;
      while (i < lines.length && !lines[i]!.startsWith('```')) i++;
      nodes.push(<pre key={start}><code>{lines.slice(start + 1, i++).join('\n')}</code></pre>);
    } else if (list.test(lines[i]!)) {
      const List = /^\d/.test(lines[i]!) ? 'ol' : 'ul';
      const children = [];
      while (i < lines.length && list.test(lines[i]!) && /^\d/.test(lines[i]!) === (List === 'ol')) {
        children.push(<li key={i}>{inline(lines[i++]!.replace(list, ''), animate, citation)}</li>);
      }
      nodes.push(<List key={start}>{children}</List>);
    } else {
      while (i < lines.length && !list.test(lines[i]!) && !lines[i]!.startsWith('```')) i++;
      nodes.push(<p key={start}>{inline(lines.slice(start, i).join('\n'), animate, citation)}</p>);
    }
  }
  return nodes;
});

/** Append-only prose. HTML and images stay literal. Only HTTP(S) destinations become links. */
export function StreamingText({ text, isStreaming, renderText, renderCitation, onComplete, className, ...rest }: StreamingTextProps) {
  const active = useRef(isStreaming);
  useEffect(() => {
    if (active.current && !isStreaming) onComplete?.();
    active.current = isStreaming;
  }, [isStreaming, onComplete]);
  return <div {...rest} className={cx('able-StreamingText', className)} data-streaming={isStreaming || undefined}>
    {renderText ? renderText(text, isStreaming) : blocks(text).map((body, index, all) =>
      <Block key={index} text={body} animate={isStreaming && index === all.length - 1} citation={renderCitation} />)}
  </div>;
}
