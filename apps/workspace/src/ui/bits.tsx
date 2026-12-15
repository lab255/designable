import type { ReactNode } from 'react';
import { Avatar, Badge, Skeleton, Text } from '@able.online/design/react';
import { useSyncExternalStore } from 'react';
import type { BadgeTone } from '../data/labels';
import { byId } from '../app/store';

/** Status as a glyph, a word and a colour. */
export function Status<K extends string>({ of, value }: { of: Record<K, { label: string; tone: BadgeTone }>; value: K }) {
  const { label, tone } = of[value];
  return <Badge tone={tone}>{label}</Badge>;
}

export function PersonName({ id, fallback = 'Unassigned' }: { id: string | null; fallback?: string }) {
  const person = byId('people', id);
  if (!person) return <Text as="span" tone="secondary" role="callout">{fallback}</Text>;
  return (
    <span className="ws-Person">
      <Avatar name={person.name} size="small" decorative />
      <span>{person.name}</span>
    </span>
  );
}

/** True while the media query matches. */
export function useMedia(query: string): boolean {
  return useSyncExternalStore((listener) => {
    const list = matchMedia(query);
    list.addEventListener('change', listener);
    return () => list.removeEventListener('change', listener);
  }, () => matchMedia(query).matches);
}

/** A titled region of a page. The title is a heading, so regions can be jumped between. */
export function Panel({ title, aside, children, flush, className }: {
  title: string; aside?: ReactNode; children: ReactNode; flush?: boolean; className?: string;
}) {
  const id = `panel-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return (
    <section className={`ws-Panel${className ? ` ${className}` : ''}`} data-flush={flush || undefined} aria-labelledby={id}>
      <div className="ws-Panel-head">
        <h2 id={id}>{title}</h2>
        {aside}
      </div>
      <div className="ws-Panel-body">{children}</div>
    </section>
  );
}

/** Placeholder rows in the shape of the table they stand in for. */
export function TableSkeleton({ rows = 12, label }: { rows?: number; label: string }) {
  return (
    <div className="ws-TableSkeleton" role="status" aria-label={`Loading ${label}`}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i}>
          <Skeleton style={{ inlineSize: '5.5rem' }} />
          <Skeleton style={{ inlineSize: `${[62, 48, 71, 55, 44, 66][i % 6]}%` }} />
          <Skeleton style={{ inlineSize: '4rem' }} />
        </div>
      ))}
    </div>
  );
}

export function PanelSkeleton({ lines = 4, label }: { lines?: number; label: string }) {
  return (
    <div className="ws-PanelSkeleton" role="status" aria-label={`Loading ${label}`}>
      {Array.from({ length: lines }, (_, i) => <Skeleton key={i} style={{ inlineSize: `${[92, 76, 84, 58, 70][i % 5]}%` }} />)}
    </div>
  );
}
