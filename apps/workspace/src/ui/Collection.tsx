'use client';

import { flushSync } from 'react-dom';
import { useAgent, useAgentScope, type ScopeOptions } from '@able.online/design/agent';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Button, Cell, Column, EmptyState, FilterBar, Icon, List, ListItem, Pagination, Row, SearchField, Select,
  ListBoxItem, Sheet, Table, TableBody, TableHeader, Text, type IconName,
} from '@able.online/design/react';
import { navigate, setQuery, useRoute, type Patch } from '../app/router';
import { number } from '../data/format';
import { useDemo } from '../app/demo';
import { useData } from '../app/store';
import { PageHeader, RegionError, Screen, useTitle } from './Screen';
import { TableSkeleton, useMedia } from './bits';

const PAGE = 50;

export interface Col<T> {
  id: string;
  label: string;
  render: (row: T) => ReactNode;
  /** What to sort by. Without it the column does not sort. */
  sort?: (row: T) => string | number;
  numeric?: boolean;
  /** Sorts by time, so its order reads as newest and oldest. */
  date?: boolean;
  /** Sorts by a fixed sequence, such as a status, so only one direction is worth offering. */
  ranked?: boolean;
  /** Only show this column when the window is at least this wide, in px. */
  from?: number;
}

export interface Filter<T> {
  key: string;
  label: string;
  options: ReadonlyArray<{ id: string; label: string; test: (row: T) => boolean }>;
}

export interface View {
  name: string;
  query: Record<string, string>;
}

export interface CollectionProps<T extends { id: string }> {
  id: string;
  read?: ScopeOptions['read'];
  target?: (row: T) => string;
  title: string;
  /** Plural noun, lower case: "orders". */
  noun: string;
  rows: readonly T[];
  columns: readonly Col<T>[];
  filters: readonly Filter<T>[];
  views?: readonly View[];
  /** Column id, with a leading minus for descending. */
  defaultSort: string;
  search: (row: T) => string;
  searchLabel: string;
  /** The page a row opens. */
  href?: (row: T) => string;
  /** Or the side sheet it opens, for records without a page of their own. */
  peek?: (row: T) => { title: string; body: ReactNode };
  /** How a row reads as a list item on a narrow screen. */
  item: (row: T) => { title: ReactNode; detail: ReactNode; end?: ReactNode };
  bulk?: (ids: string[], clear: () => void) => ReactNode;
  actions?: ReactNode;
  empty: { icon: IconName; title: string; body: string; action?: ReactNode };
  /** The column that fails in the "partial" demo state. */
  fragile?: { column: string; what: string };
}

function storedViews(id: string): View[] {
  try {
    return JSON.parse(localStorage.getItem(`quayside.views.${id}`) ?? '[]') as View[];
  } catch {
    return [];
  }
}

export function Collection<T extends { id: string }>(props: CollectionProps<T>) {
  const { id, title, noun, columns, filters, views = [], defaultSort, search, searchLabel, href, peek, item, bulk, actions, empty, fragile } = props;
  useTitle(title);
  useData();
  const { query } = useRoute();
  const demo = useDemo();
  const { waitForTarget, targetAttributes, retained, releaseRetained, marks } = useAgent();
  const docked = useMedia('(width >= 45rem)') && query.has('assistant');
  const [smallPane, setSmallPane] = useState(false);
  const compact = useMedia('(max-width: 639px)') || (docked && smallPane);
  const width = useWidth();
  const [filtering, setFiltering] = useState(false);
  const region = useRef<HTMLDivElement>(null);
  const [mine, setMine] = useState(() => storedViews(id));

  const q = query.get('q') ?? (demo === 'no-results' ? 'flux capacitor' : '');
  const [text, setText] = useState(q);
  const typed = useRef(q);
  useEffect(() => {
    if (q !== typed.current) setText(q);
    typed.current = q;
  }, [q]);
  useEffect(() => {
    if (text === typed.current) return;
    const timer = setTimeout(() => {
      typed.current = text;
      setQuery({ q: text, page: null, demo: demo === 'no-results' ? null : demo === 'live' ? null : demo }, { replace: true });
    }, 180);
    return () => clearTimeout(timer);
  }, [text, demo]);

  const rows = demo === 'empty' ? [] : props.rows;
  const active = filters.flatMap((f) => {
    const option = f.options.find((o) => o.id === query.get(f.key));
    return option ? [{ filter: f, option }] : [];
  });
  const activeKey = active.map((a) => `${a.filter.key}=${a.option.id}`).join('&');

  const sortParam = query.get('sort') ?? defaultSort;
  const sortId = sortParam.replace(/^-/, '');
  const descending = sortParam.startsWith('-');

  const matches = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const out = rows.filter((row) => {
      if (!active.every((a) => a.option.test(row))) return false;
      if (!words.length) return true;
      const hay = search(row).toLowerCase();
      return words.every((w) => hay.includes(w));
    });
    const by = columns.find((c) => c.id === sortId)?.sort;
    if (!by) return out;
    const collator = new Intl.Collator('en-GB', { numeric: true });
    const sign = descending ? -1 : 1;
    return out
      .map((row) => [by(row), row] as const)
      .sort(([a], [b]) => sign * (typeof a === 'number' && typeof b === 'number' ? a - b : collator.compare(String(a), String(b))))
      .map(([, row]) => row);
    // `activeKey` stands for `active`, whose identity changes every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, q, activeKey, sortId, descending]);

  // Table and List share an already filtered, paginated slice. Preserve the
  // pre-save position even when the data update precedes the tool result.
  const view = JSON.stringify([q, activeKey, sortParam, query.get('page'), demo]);
  const previous = useRef({ view, ids: matches.map(r => r.id) });
  const found = [...matches];
  if (props.target && previous.current.view === view) {
    const held = new Set(retained.get(id));
    for (const [target, mark] of marks) {
      if (mark.state === 'applying' && target.startsWith(id + '/')) held.add(target.split('/')[1]!);
    }
    if (held.size) {
      const positions = previous.current.ids.flatMap((key, i) => held.has(key) ? [{ key, i }] : []);
      for (const { key, i } of positions) {
        const row = rows.find(r => r.id === key);
        if (!row) continue;
        const at = found.findIndex(r => r.id === key);
        if (at >= 0) found.splice(at, 1);
        found.splice(i, 0, row);
      }
    }
  }
  useEffect(() => { previous.current = { view, ids: found.map(r => r.id) }; });
  useEffect(() => () => releaseRetained(id), [view, id, releaseRetained]);
  const pages = Math.max(1, Math.ceil(found.length / PAGE));
  const page = Math.min(pages, Math.max(1, Number(query.get('page')) || 1));
  const shown = found.slice((page - 1) * PAGE, page * PAGE);

  const sel = query.get('sel');
  const selected = useMemo(() => (sel === 'all' ? new Set(found.map((r) => r.id)) : new Set(sel ? sel.split(',') : [])), [sel, found]);
  const select = (ids: Iterable<string>) => setQuery({ sel: [...ids].join(',') }, { replace: true });
  const clear = () => {
    setQuery({ sel: null }, { replace: true });
    requestAnimationFrame(() => region.current?.querySelector<HTMLElement>('[role=grid]')?.focus());
  };
  const onSelectionChange = (keys: 'all' | Set<string | number>) =>
    select(keys === 'all' ? new Set([...selected, ...shown.map((r) => r.id)]) : [...keys].map(String));

  const filterQuery: Record<string, string> = Object.fromEntries(active.map((a) => [a.filter.key, a.option.id]));
  if (q) filterQuery.q = q;
  const same = (view: View) => {
    const a = Object.entries(view.query).filter(([k]) => k !== 'sort');
    return a.length === Object.keys(filterQuery).length && a.every(([k, v]) => filterQuery[k] === v);
  };
  const allViews: View[] = [{ name: `All ${noun}`, query: {} }, ...views, ...mine];
  const current = allViews.find(same);
  const apply = (next: Record<string, string>) => {
    const patch: Patch = { q: null, page: null, sel: null, sort: query.get('sort') };
    for (const f of filters) patch[f.key] = null;
    if (demo === 'no-results') patch.demo = null;
    setQuery({ ...patch, ...next });
  };

  const opened = peek && query.get('open') ? rows.find((r) => r.id === query.get('open')) : undefined;
  const sheet = opened && peek ? peek(opened) : undefined;
  const visible = columns.filter((c) => width >= (c.from ?? 0));
  const open = (key: string) => {
    const row = shown.find((r) => r.id === key);
    if (!row) return;
    if (href) navigate(href(row));
    else setQuery({ open: key });
  };

  useEffect(() => {
    const node = region.current;
    if (!node || !docked) return;
    const observer = new ResizeObserver(([entry]) => setSmallPane(entry!.contentRect.width < 560));
    observer.observe(node);
    return () => observer.disconnect();
  }, [demo, docked, rows.length === 0]);

  useAgentScope(id, {
    read: props.read,
    async reveal(target) {
      const index = found.findIndex(row => target.startsWith(props.target?.(row) + '/'));
      if (index < 0) {
        const row = rows.find(row => target.startsWith(props.target?.(row) + '/'));
        if (!row) return { status: 'gone', reason: 'This record is unavailable.' };
        const unhide = () => flushSync(() => apply({ q: row.id }));
        // On a phone Show has already collapsed the sheet and unmounted the change list.
        if (matchMedia('(width < 45rem)').matches) {
          unhide();
          return { status: 'shown', node: await waitForTarget(target) };
        }
        return { status: 'hidden', reason: 'Hidden by the current search or filters.', unhide };
      }
      const next = Math.floor(index / PAGE) + 1;
      if (next !== page) setQuery({ page: String(next) });
      return { status: 'shown', node: await waitForTarget(target) };
    },
  });
  const mark = (row: T) => {
    if (!props.target) return {};
    return targetAttributes(props.target(row));
  };

  const finder = <SearchField aria-label={searchLabel} placeholder={searchLabel} value={text} onChange={setText} className="ws-Collection-search" />;

  return (
    <Screen id={id} what={noun} skeleton={<TableSkeleton label={noun} />} header={<PageHeader title={title} actions={actions} />}>
      {(screen) => rows.length === 0 ? (
        <EmptyState icon={<Icon name={empty.icon} />} title={empty.title} action={empty.action}>{empty.body}</EmptyState>
      ) : (
        <div className="ws-Collection" ref={region}>
          {screen.partial && fragile && <RegionError what={fragile.what} onRetry={screen.retry} />}
          {(allViews.length > 1 || !current) && <nav aria-label="Saved views" className="ws-Views">
            {allViews.map((view) => (
              <Button key={view.name} variant="ghost" className="ws-View" aria-current={view === current ? 'true' : undefined} onPress={() => apply(view.query)}>
                {view.name}
              </Button>
            ))}
            {!current && demo !== 'no-results' && (
              <Button variant="ghost" tone="accent" iconStart={<Icon name="bookmark" />} onPress={() => {
                const next = [...mine, { name: [...active.map((a) => a.option.label), q && `“${q}”`].filter(Boolean).join(', '), query: filterQuery }];
                setMine(next);
                try { localStorage.setItem(`quayside.views.${id}`, JSON.stringify(next)); } catch { /* Kept for this visit. */ }
              }}>Save this view</Button>
            )}
          </nav>}
          {selected.size > 0 ? (
            <div className="ws-Bulk" role="group" aria-label={`Actions for selected ${noun}`}>
              <strong role="status">{number(selected.size)} selected</strong>
              {bulk?.([...selected], clear)}
              {sel !== 'all' && selected.size >= shown.length && found.length > shown.length && (
                <Button variant="link" onPress={() => setQuery({ sel: 'all' }, { replace: true })}>Select all {number(found.length)}</Button>
              )}
              <Button variant="ghost" onPress={clear}>Clear selection</Button>
            </div>
          ) : (
            <>
            {compact && (
              <div className="ws-Find" style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--able-space-control)' }}>
                {finder}
                <Select aria-label="Sort by" selectedKey={sortParam} onSelectionChange={(key) => setQuery({ sort: String(key), page: null })}>
                  {columns.flatMap(sortChoices).map((choice) => <ListBoxItem key={choice.id} id={choice.id}>{choice.label}</ListBoxItem>)}
                </Select>
                <Button aria-expanded={filtering} aria-controls={`${id}-filters`} iconEnd={<Icon name={filtering ? 'chevron-up' : 'chevron-down'} />} onPress={() => setFiltering(!filtering)}>
                  {active.length ? `Filters, ${active.length} on` : 'Filters'}
                </Button>
              </div>
            )}
            {(!compact || filtering) && <FilterBar id={`${id}-filters`}
              filters={filters.map((f) => ({ label: f.label, options: f.options.map((o) => o.label) }))}
              value={Object.fromEntries(active.map((a) => [a.filter.label, a.option.label]))}
              onChange={(value) => {
                const patch: Patch = { page: null };
                for (const f of filters) patch[f.key] = f.options.find((o) => o.label === value[f.label])?.id ?? null;
                setQuery(patch);
              }}
            >
              {!compact && finder}
            </FilterBar>}
            </>
          )}
          {shown.length === 0 ? (
            <EmptyState icon={<Icon name="search" />} title={`No ${noun} match`} action={<Button onPress={() => apply({})}>Clear search and filters</Button>}>
              Nothing matches {[...active.map((a) => `${a.filter.label.toLowerCase()} “${a.option.label}”`), q && `“${q}”`].filter(Boolean).join(' and ')}.
            </EmptyState>
          ) : compact ? (
            <List aria-label={title} items={shown.map((row) => ({ id: row.id, row }))} selectionMode={bulk ? 'multiple' : 'none'} selectedKeys={selected}
              onSelectionChange={onSelectionChange} onAction={(key) => open(String(key))} dependencies={[columns, sel, targetAttributes]} className="ws-List">
              {({ row }) => {
                const { title: name, detail, end } = item(row);
                return (
                  <ListItem {...mark(row)} id={row.id} textValue={row.id}>
                    <span className="ws-List-text">
                      <span className="ws-List-title">{name}</span>
                      <Text as="span" role="callout" tone="secondary">{detail}</Text>
                    </span>
                    {end && <span className="ws-List-end">{end}</span>}
                  </ListItem>
                );
              }}
            </List>
          ) : (
            <Table aria-label={title} selectionMode={bulk ? 'multiple' : 'none'} selectedKeys={selected} onSelectionChange={onSelectionChange}
              onRowAction={(key) => open(String(key))} className="ws-Table"
              sortDescriptor={{ column: sortId, direction: descending ? 'descending' : 'ascending' }}
              onSortChange={(next) => setQuery({ sort: `${next.direction === 'descending' ? '-' : ''}${next.column}`, page: null })}>
              <TableHeader>
                {visible.map((c, i) => (
                  <Column key={c.id} id={c.id} isRowHeader={i === 0} allowsSorting={!!c.sort} className={c.numeric ? 'ws-number' : undefined}>{c.label}</Column>
                ))}
              </TableHeader>
              <TableBody items={shown.map((row) => ({ id: row.id, row }))} dependencies={[visible.length, demo, targetAttributes]}>
                {({ row }) => (
                  <Row {...mark(row)} id={row.id}>
                    {visible.map((c) => (
                      <Cell key={c.id} data-grid-column={props.target ? c.id : undefined} className={c.numeric ? 'ws-number' : undefined}>
                        {screen.partial && c.id === fragile?.column ? <Text as="span" tone="secondary"><span aria-hidden="true">—</span><span className="able-visually-hidden">Not available</span></Text> : c.render(row)}
                      </Cell>
                    ))}
                  </Row>
                )}
              </TableBody>
            </Table>
          )}
          {found.length > 0 && (
            <div className="ws-Collection-foot">
              <Text role="callout" tone="secondary" numeric aria-live="polite">
                {number((page - 1) * PAGE + 1)}–{number(Math.min(found.length, page * PAGE))} of {number(found.length)} {noun}
              </Text>
              {pages > 1 && <Pagination pageCount={pages} page={page} onPageChange={(next) => {
                setQuery({ page: next === 1 ? null : String(next) });
                region.current?.scrollIntoView({ block: 'start' });
              }} />}
            </div>
          )}
          {peek && (
            <Sheet title={sheet?.title ?? ''} isOpen={!!sheet} onOpenChange={(isOpen) => !isOpen && setQuery({ open: null })}>
              {sheet?.body}
            </Sheet>
          )}
        </div>
      )}
    </Screen>
  );
}

/** Both directions of a column, in the words people use for what it holds. */
function sortChoices<T>(column: Col<T>): Array<{ id: string; label: string }> {
  if (!column.sort) return [];
  if (column.ranked) return [{ id: column.id, label: column.label }];
  const [up, down] = column.date ? ['oldest first', 'newest first'] : column.numeric ? ['low to high', 'high to low'] : ['A to Z', 'Z to A'];
  const label = column.label.replace(/, [€%]$/, '');
  return [{ id: column.id, label: `${label}, ${up}` }, { id: `-${column.id}`, label: `${label}, ${down}` }];
}

const STEPS = [640, 800, 960, 1120, 1280, 1440];
/** The window width, rounded down to a step, so resizing does not redraw the table on every pixel. */
function useWidth(): number {
  const [width, setWidth] = useState(() => step(window.innerWidth));
  useEffect(() => {
    const onResize = () => setWidth(step(window.innerWidth));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return width;
}
const step = (w: number) => STEPS.filter((s) => s <= w).at(-1) ?? 0;

/** One option per distinct value, for filters over plain text columns. */
export function optionsFrom<T>(values: readonly string[], read: (row: T) => string) {
  return values.map((value) => ({ id: value.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/-+$/, ''), label: value, test: (row: T) => read(row) === value }));
}
/** Options from a status table. */
export function optionsOf<T, K extends string>(labels: Record<K, { label: string }>, read: (row: T) => K) {
  return (Object.keys(labels) as K[]).map((id) => ({ id, label: labels[id].label, test: (row: T) => read(row) === id }));
}
