import type { ReactNode } from 'react';
import { CodeBlock, type CodeLine } from '@able.online/design/marketing';

/** Comments, strings and JSON keys: enough to find your place in a short sample. */
function tokens(line: string): CodeLine {
  return line.split(/(#.*|"(?:[^"\\]|\\.)*"|'[^']*')/g).filter(Boolean).map((text, i, all) => {
    if (text.startsWith('#')) return { text, kind: 'comment' as const };
    if (!/^["']/.test(text)) return text;
    return { text, kind: all[i + 1]?.startsWith(':') ? 'name' as const : 'string' as const };
  });
}

export function Code({ language, title, children }: { language: string; title?: string; children: string }) {
  return <CodeBlock language={language} title={title} code={children.split('\n').map(tokens)} />;
}

export function Updated({ date, children }: { date: string; children: ReactNode }) {
  return <p>Updated <time dateTime={date}>{children}</time></p>;
}
