'use client';

import { useEffect, useId, useRef, useState, type ComponentPropsWithRef, type ReactNode } from 'react';
import { useLocale } from 'react-aria-components';
import { Button } from '../../react/button/Button';
import { Icon } from '../../react/icon/Icon';
import { useLiveRegion } from '../../react/live-region/useLiveRegion';
import { useMessages } from '../../react/messages/Messages';
import type { Strings } from '../../react/messages/catalogue';
import { cx } from '../../react/shared';
import { useOverflows } from '../useOverflows';

/** What a piece of code is, for the few kinds worth telling apart. */
export type CodeTokenKind = 'keyword' | 'string' | 'number' | 'comment' | 'name' | 'punctuation';

export interface CodeToken {
  text: string;
  kind?: CodeTokenKind;
}

/** A line of code: plain text, or text and tokens from your own highlighter. */
export type CodeLine = string | readonly (string | CodeToken)[];

export interface CodeBlockProps extends Omit<ComponentPropsWithRef<'figure'>, 'title' | 'children'> {
  /** The code: a string, or lines already split into tokens. */
  code: string | readonly CodeLine[];
  /** The file's name, or what the example shows. It also names the block. */
  title?: string;
  /** The language, as a reader would say it: "TypeScript", "Shell". */
  language?: string;
  /** Lines to draw attention to, counted from 1: `[3, [6, 8]]`. */
  highlight?: readonly (number | readonly [from: number, to: number])[];
  /** Number the lines, for code the text refers to by line. */
  lineNumbers?: boolean;
  /** Your own words for this block. */
  labels?: { block?: string; copy?: string; copied?: string; failedHelp?: string; highlighted?: string };
  /** Translate what this one says itself. For a whole app, pass `messages` to the `DesignProvider`. */
  strings?: Strings<'codeBlock'>;
  /** Called after the code is on the clipboard. */
  onCopy?: () => void;
}

const lineText = (line: CodeLine) => (typeof line === 'string' ? line : line.map((part) => (typeof part === 'string' ? part : part.text)).join(''));

function draw(line: CodeLine): ReactNode {
  if (typeof line === 'string') return line;
  return line.map((part, index) =>
    typeof part === 'string' || !part.kind
      ? <span key={index}>{typeof part === 'string' ? part : part.text}</span>
      : <span key={index} className="able-CodeBlock-token" data-kind={part.kind}>{part.text}</span>,
  );
}

/**
 * A block of code to read and to copy.
 *
 * It does not highlight syntax itself: give it plain text, or tokens from
 * whatever highlighter your build already runs. Tokens are told apart by
 * weight and one accent rather than a rainbow. Long lines scroll inside the
 * block, which then becomes a keyboard stop. The copy button reports what
 * happened in place and to screen readers; if the browser refuses, the code
 * is selected instead. Code always reads left to right.
 */
export function CodeBlock({ code, title, language, highlight = [], lineNumbers, labels, strings, onCopy, className, ...rest }: CodeBlockProps) {
  const id = useId();
  const m = useMessages('codeBlock', strings);
  const { locale } = useLocale();
  const copyText = labels?.copy ?? m.copy;
  const copiedText = labels?.copied ?? m.copied;
  // Announced, and shown, when the clipboard is refused.
  const failedText = labels?.failedHelp ?? m.failed;
  const scroller = useRef<HTMLPreElement>(null);
  const content = useRef<HTMLElement>(null);
  const overflows = useOverflows(scroller);
  const [result, setResult] = useState<'rest' | 'copied' | 'failed'>('rest');
  const [live, announce] = useLiveRegion();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const lines: readonly CodeLine[] = typeof code === 'string' ? code.replace(/\n$/, '').split('\n') : code;
  const marked = (line: number) => highlight.some((range) => (typeof range === 'number' ? range === line : line >= range[0] && line <= range[1]));
  const ranges = highlight.map((range) => [range].flat().map((line) => line.toLocaleString(locale)).join('–'));
  const marks = labels?.highlighted != null ? `${labels.highlighted} ${ranges.join(', ')}` : m.highlighted(ranges);
  const block = labels?.block ?? m.block;
  const name = title ?? (!language ? block : labels?.block != null ? `${block}, ${language}` : m.blockIn(language));

  async function copy() {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(lines.map(lineText).join('\n'));
      setResult('copied');
      announce(copiedText);
      onCopy?.();
      timer.current = setTimeout(() => setResult('rest'), 2400);
    } catch {
      // Refused, or not a secure page. Do the first half of the job instead.
      if (content.current) window.getSelection()?.selectAllChildren(content.current);
      setResult('failed');
      announce(failedText);
    }
  }

  return (
    <figure {...rest} className={cx('able-CodeBlock', className)} data-numbered={lineNumbers || undefined}>
      <figcaption className="able-CodeBlock-bar">
        <span className="able-CodeBlock-name">
          {title != null && <span className="able-CodeBlock-title">{title}</span>}
          {language != null && <span className="able-CodeBlock-language">{language}</span>}
        </span>
        <Button variant="ghost" size="small" className="able-CodeBlock-copy" aria-describedby={`${id}-name`} onPress={copy}>
          {/* Both words hold the space, so the button never changes width. */}
          <span className="able-CodeBlock-words">
            {(['rest', 'copied'] as const).map((state) => (
              <span key={state} data-shown={(state === 'copied') === (result === 'copied') || undefined} aria-hidden={(state === 'copied') !== (result === 'copied') || undefined}>
                <Icon name={state === 'rest' ? 'copy' : 'check'} size="small" />
                {state === 'rest' ? copyText : copiedText}
              </span>
            ))}
          </span>
        </Button>
      </figcaption>
      <span id={`${id}-name`} hidden>{name}</span>
      {ranges.length > 0 && <p id={`${id}-marks`} className="able-visually-hidden">{marks}</p>}
      {/* A group, not a landmark: a page of examples would bury its real regions. */}
      <pre
        ref={scroller}
        dir="ltr"
        translate="no"
        className="able-CodeBlock-scroll"
        role="group"
        aria-labelledby={`${id}-name`}
        aria-describedby={ranges.length > 0 ? `${id}-marks` : undefined}
        tabIndex={overflows ? 0 : undefined}
      >
        <code ref={content} className="able-CodeBlock-code">
          {lines.map((line, index) => (
            <span key={index} className="able-CodeBlock-line" data-highlighted={marked(index + 1) || undefined}>
              {draw(line)}{'\n'}
            </span>
          ))}
        </code>
      </pre>
      {result === 'failed' && <p className="able-CodeBlock-help" aria-hidden="true"><Icon name="warning" size="small" /><span>{failedText}</span></p>}
      {live}
    </figure>
  );
}
