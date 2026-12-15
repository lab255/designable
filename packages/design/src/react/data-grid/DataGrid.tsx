'use client';
import {
  createElement,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type CSSProperties,
  type ReactNode,
} from 'react';
import {
  Button as SortButton,
  Table,
  TableHeader,
  Column,
  ColumnResizer,
  ResizableTableContainer,
  TableBody,
  Row,
  Cell,
  Virtualizer,
  useDragAndDrop,
  TableLayout,
  ListLayout,
  type SortDescriptor,
  type Selection,
} from 'react-aria-components';
import { useMessages } from '../messages/Messages';
import type { Strings } from '../messages/catalogue';
import { useLocale } from 'react-aria-components';
import { ColumnOptions } from './ColumnOptions';
import { DensityRegion } from '../provider/DesignProvider';
import { Pagination } from '../pagination/Pagination';
import { Menu, MenuTrigger, MenuItem } from '../menu/Menu';
import { Switch } from '../switch/Switch';
import { NumberField } from '../number-field/NumberField';
import { Popover, PopoverTrigger } from '../popover/Popover';
import { Button } from '../button/Button';
import { Checkbox } from '../checkbox/Checkbox';
import { Stack, Inline } from '../layout/Layout';
import { List, ListItem } from '../list/List';
import { Icon } from '../icon/Icon';
import { Badge } from '../badge/Badge';
import { Skeleton, type SkeletonProps } from '../skeleton/Skeleton';
import { EmptyState } from '../empty-state/EmptyState';
import { ErrorState } from '../page-state/PageState';
import { cx, type Status } from '../shared';
// Virtual cells are absolutely positioned. Pin their layout wrappers as well as the cells.
class GridLayout extends TableLayout<unknown> {
  protected override isStickyColumn(node: { props?: Record<string, unknown> }) {
    return Boolean(node.props?.['data-pin']);
  }
}
export interface DataColumn<T> {
  id: string;
  label: string;
  value: (row: T) => string | number;
  render?: (row: T) => ReactNode;
  status?: (row: T) => Status;
  sortable?: boolean;
  numeric?: boolean;
  decimals?: number;
  minWidth?: number;
}
/** Portable preferences. The identity column stays first and visible. Unknown column IDs
 * are ignored, new columns follow saved ones, and widths are in CSS pixels. */
export interface DataGridViewState {
  hiddenColumns: string[];
  columnWidths: Record<string, number>;
  columnOrder: string[];
  density: 'regular' | 'compact';
  sort?: SortDescriptor;
  filters: Record<string, string>;
  pageSize: number;
}
export interface DataGridProps<T extends { id: string }> extends Omit<ComponentPropsWithRef<'div'>, 'children'> {
  label: string;
  strings?: Strings<'dataGrid'>;
  /** Controlled preferences. Supply the updated snapshot back to the grid on each change.
   * The legacy sort prop takes precedence. Persist custom row order via onReorder. */
  viewState?: Partial<DataGridViewState>;
  /** Initial preferences for an uncontrolled grid. */
  defaultViewState?: Partial<DataGridViewState>;
  onViewStateChange?: (next: DataGridViewState) => void;
  rows: readonly T[];
  columns: readonly DataColumn<T>[];
  density?: 'compact' | 'regular';
  pinned?: boolean;
  selectable?: boolean;
  selectedIds?: ReadonlySet<string>;
  onSelectionChange?: (ids: Set<string>) => void;
  sort?: SortDescriptor;
  onSortChange?: (sort: SortDescriptor) => void;
  expandedIds?: ReadonlySet<string>;
  onExpandedChange?: (ids: Set<string>) => void;
  bulkActions?: (ids: ReadonlySet<string>, clear: () => void) => ReactNode;
  details?: (row: T) => ReactNode;
  loading?: boolean;
  loadingAnimation?: SkeletonProps['animation'];
  /** Defaults to virtual scrolling over 200 rows. Pagination takes precedence. */
  virtualized?: boolean;
  /** Enable client pagination. Select all applies to one page. Clear selection clears all pages. */
  pagination?: boolean;
  pageSizeOptions?: readonly number[];
  /** Supply a handler to enable custom ordering. Persist the returned full ordered array. */
  onReorder?: (rows: T[]) => void;
  /** Clear a controlled sort when Custom order is chosen. */
  onClearSort?: () => void;
  error?: string;
  onRetry?: () => void;
  filterSummary?: string;
  onClearFilters?: () => void;
  emptyAction?: ReactNode;
}
function toggle(ids: ReadonlySet<string>, id: string) {
  const next = new Set(ids);
  if (!next.delete(id)) next.add(id);
  return next;
}
/** Compare records by column. Use stable string IDs and control sort, expansion and selection for URL persistence.
 * Plain click, Ctrl/Cmd-click and Space toggle one row. Shift-click and Shift-arrows extend a range on the current page.
 * Selections persist across filters and pages. Select all applies to the visible page, Clear selection to all pages.
 * Enter on a column heading sorts. Use the column separator to resize with arrows.
 * The first column names the row. Supply decimals for fixed precision. */
export function DataGrid<T extends { id: string }>(props: DataGridProps<T>) {
  if (!props.loading) return <GridContent {...props} />;
  // Reuse the real header, row metrics and list breakpoint. Never call a consumer's
  // render or value functions with a synthetic row.
  const count = Math.min(50, props.rows.length || (props.pagination ? props.pageSizeOptions?.[0] : 5) || 5);
  const placeholders = Array.from({ length: count }, (_, index) => ({ id: 'loading-' + index, index }));
  return (
    <GridContent<(typeof placeholders)[number]>
      {...props}
      rows={placeholders}
      columns={props.columns.map(({ id, label, numeric, sortable, minWidth }, column) => ({
        id,
        label,
        numeric,
        sortable,
        minWidth,
        value: (row) => row.id,
        render: (row) => (
          <Skeleton
            animation={props.loadingAnimation}
            style={
              {
                '--able-_line': row.index % 6,
                inlineSize: 52 + ((row.index * 17 + column * 23) % 36) + '%',
                marginInlineStart: numeric ? 'auto' : undefined,
              } as CSSProperties
            }
          />
        ),
      }))}
      details={props.details ? () => null : undefined}
      onReorder={props.onReorder ? () => {} : undefined}
      expandedIds={undefined}
      selectedIds={undefined}
      bulkActions={undefined}
      error={undefined}
      virtualized={false}
      sort={undefined}
    />
  );
}
function GridContent<T extends { id: string }>({
  label,
  rows,
  columns: source,
  strings,
  viewState,
  defaultViewState,
  onViewStateChange,
  density = 'regular',
  pinned,
  selectable = true,
  selectedIds,
  onSelectionChange,
  sort,
  onSortChange,
  expandedIds,
  onExpandedChange,
  bulkActions,
  details,
  loading,
  loadingAnimation,
  virtualized,
  pagination,
  pageSizeOptions = [10, 25, 50, 100],
  onReorder,
  onClearSort,
  error,
  onRetry,
  filterSummary,
  onClearFilters,
  emptyAction,
  className,
  ...rest
}: DataGridProps<T>) {
  const m = useMessages('dataGrid', strings);
  const { locale } = useLocale();
  const [localView, setLocalView] = useState<Partial<DataGridViewState>>(() => defaultViewState ?? {});
  const view = viewState ?? localView;
  const [page, setPage] = useState(1);
  const sizes = [...new Set(pageSizeOptions.filter((n) => Number.isSafeInteger(n) && n > 0))];
  if (!sizes.length) sizes.push(10);
  const pageSize = view.pageSize && sizes.includes(view.pageSize) ? view.pageSize : sizes[0]!;
  const [moveMessage, announceMove] = useState('');
  const allColumns = useMemo(() => {
    const remaining = new Map(source.map((c) => [c.id, c]));
    const ordered: DataColumn<T>[] = [];
    for (const id of [source[0]?.id, ...(view.columnOrder ?? [])]) {
      if (id == null) continue;
      const column = remaining.get(id);
      if (column) ordered.push(column);
      remaining.delete(id);
    }
    return [...ordered, ...remaining.values()];
  }, [source, view.columnOrder]);
  const hidden = useMemo(
    () =>
      new Set(
        allColumns
          .slice(1)
          .filter((c) => view.hiddenColumns?.includes(c.id))
          .map((c) => c.id),
      ),
    [allColumns, view.hiddenColumns],
  );
  const columns = useMemo(() => allColumns.filter((c) => !hidden.has(c.id)), [allColumns, hidden]);
  const compact = (view.density ?? density) === 'compact';
  const [selected, setSelected] = useState(new Set<string>());
  const [expanded, setExpanded] = useState(new Set<string>());
  const widths = view.columnWidths ?? {};
  const filters = useMemo(() => (loading ? {} : (view.filters ?? {})), [loading, view.filters]);
  const sorting = sort ?? view.sort;
  function update(patch: Partial<DataGridViewState>) {
    const next: DataGridViewState = {
      columnOrder: allColumns.map((c) => c.id),
      hiddenColumns: [...hidden],
      columnWidths: widths,
      density: compact ? 'compact' : 'regular',
      sort: sorting,
      filters,
      pageSize,
      ...patch,
    };
    if (viewState === undefined) setLocalView((old) => ({ ...old, ...patch }));
    onViewStateChange?.(next);
  }
  // When a column reaches a boundary its move button becomes disabled. Keep
  // focus in the same group so the move can be reversed or the dialog dismissed.
  const moving = useRef<HTMLElement | null>(null);
  const [columnAnnouncement, announceColumn] = useState('');
  useLayoutEffect(() => {
    const button = moving.current;
    moving.current = null;
    if (!button?.isConnected) return;
    const group = button.parentElement;
    const target = button.matches(':disabled') ? group?.querySelector<HTMLElement>('button:enabled') : button;
    target?.focus();
    const index = allColumns.findIndex((c) => c.id === group?.dataset.moveColumn);
    if (index >= 0)
      announceColumn(m.columnPosition(allColumns[index]!.label, index + 1, allColumns.length, locale));
  }, [allColumns, locale, m]);
  function shiftColumn(i: number, by: -1 | 1, button: Element) {
    moving.current = button.closest('button');
    const columnOrder = allColumns.map((c) => c.id);
    columnOrder.splice(i + by, 0, ...columnOrder.splice(i, 1));
    update({ columnOrder });
  }
  const [measured, measure] = useState<Record<string, number>>({});
  const [labelWidths, setLabelWidths] = useState<Record<string, number>>({});
  const [selectionWidth, setSelectionWidth] = useState(44);
  const [line, setLine] = useState<number>();
  const [small, setSmall] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setSmall(entry.contentRect.width < 480);
    });
    const probe = container.current!.querySelector<HTMLElement>('.able-DataGrid-measure')!;
    const metrics = new ResizeObserver(([entry]) => {
      if (entry) {
        setLine(Math.ceil(entry.contentRect.height));
        setSelectionWidth(Math.ceil(entry.contentRect.width));
      }
    });
    // Read the CSS probe before paint to avoid a frame at the fallback width.
    setSmall(container.current!.clientWidth < 480);
    setLine(Math.ceil(probe.getBoundingClientRect().height));
    setSelectionWidth(Math.ceil(probe.getBoundingClientRect().width));
    metrics.observe(probe);
    observer.observe(container.current!);
    return () => {
      observer.disconnect();
      metrics.disconnect();
    };
  }, []);
  // Measure the actual label face, tracking, sort glyph and hit targets. Fixed
  // character estimates split short words in large-type and machine kits.
  useLayoutEffect(() => {
    const labels = container.current!.querySelectorAll<HTMLElement>('[data-grid-measure]');
    function update() {
      setLabelWidths(
        Object.fromEntries(
          Array.from(labels, (node) => [node.dataset.gridMeasure!, Math.ceil(node.getBoundingClientRect().width)]),
        ),
      );
    }
    update();
    const observer = new ResizeObserver(update);
    labels.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [allColumns]);
  const reorderWidth = labelWidths.reorder ?? selectionWidth * 2;
  const ids = selectedIds ?? selected;
  const opened = expandedIds ?? expanded;

  const bulk = selectable && ids.size > 0;
  const filtered = useMemo(() => {
    const terms = allColumns.flatMap((c) =>
      filters[c.id]?.trim() ? [{ c, q: filters[c.id]!.trim().toLowerCase() }] : [],
    );
    return terms.length
      ? rows.filter((row) => terms.every(({ c, q }) => String(c.value(row)).toLowerCase().includes(q)))
      : rows;
  }, [rows, filters, allColumns]);
  const sorted = useMemo(() => {
    const column = allColumns.find((c) => c.id === sorting?.column);
    if (!column) return filtered;
    const collator = new Intl.Collator(locale, { numeric: true });
    return [...filtered].sort((a, b) => {
      const x = column.value(a),
        y = column.value(b);
      return (
        (sorting?.direction === 'descending' ? -1 : 1) *
        (typeof x === 'number' && typeof y === 'number' ? x - y : collator.compare(String(x), String(y)))
      );
    });
  }, [filtered, allColumns, sorting, locale]);
  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const offset = pagination ? (currentPage - 1) * pageSize : 0;
  const visible = useMemo(
    () => (pagination ? sorted.slice(offset, offset + pageSize) : sorted),
    [sorted, pagination, offset, pageSize],
  );
  const moveEnabled = !!onReorder && !sorting;
  function reorder(keys: Set<string>, target: string, after: boolean) {
    if (!moveEnabled || keys.has(target)) return;
    const remaining = rows.filter((row) => !keys.has(row.id));
    const index = remaining.findIndex((row) => row.id === target);
    if (index < 0) return;
    const moved = rows.filter((row) => keys.has(row.id));
    remaining.splice(index + Number(after), 0, ...moved);
    onReorder?.(remaining);
    announceMove(m.moved(moved.map(name), name(rows.find((row) => row.id === target)!), after));
  }
  const { dragAndDropHooks } = useDragAndDrop<T>({
    isDisabled: !moveEnabled,
    pointerDragSource: 'handle',
    getItems: (keys) => Array.from(keys, (key) => ({ 'text/plain': String(key) })),
    onReorder: ({ keys, target }) => {
      if (target.dropPosition !== 'on')
        reorder(new Set([...keys].map(String)), String(target.key), target.dropPosition === 'after');
    },
  });
  const options = {
    messages: m,
    filters,
    sort: sorting,
    onSort: changeSort,
    onFilter: (id: string, v: string) => {
      setPage(1);
      const next = { ...filters, [id]: v };
      if (!v) delete next[id];
      update({ filters: next });
    },
    onClearSort:
      sort && !onClearSort
        ? undefined
        : () => {
            update({ sort: undefined });
            onClearSort?.();
            setPage(1);
          },
  };
  function changeSort(next: SortDescriptor) {
    setPage(1);
    if (!sort || viewState) update({ sort: next });
    onSortChange?.(next);
  }
  // Keep React Aria’s range anchor on the original page Selection. A new Set of IDs
  // (e.g. from a URL) carries the same membership but loses the anchor on every arrow.
  const [range, setRange] = useState<Selection>(new Set());
  const pageIds = useMemo(() => new Set(visible.filter((r) => ids.has(r.id)).map((r) => r.id)), [visible, ids]);
  const selectionKeys =
    range !== 'all' && range.size === pageIds.size && [...range].every((id) => pageIds.has(String(id)))
      ? range
      : pageIds;
  function choose(keys: Selection) {
    setRange(keys);
    const next = new Set(ids);
    for (const row of visible) next.delete(row.id);
    for (const key of keys === 'all' ? visible.map((r) => r.id) : keys) next.add(String(key));
    const fromHeader = container.current?.querySelector('.able-DataGrid-head')?.contains(document.activeElement);
    setSelected(next);
    onSelectionChange?.(next);
    if (fromHeader || (keys === 'all' && small))
      requestAnimationFrame(() =>
        container.current?.querySelector<HTMLElement>('.able-DataGrid-bulk button')?.focus(),
      );
  }
  function clear() {
    setRange(new Set());
    setSelected(new Set());
    onSelectionChange?.(new Set());
    container.current?.querySelector<HTMLElement>('[role=row][data-key]')?.focus();
  }
  const selection = {
    selectionMode: selectable ? ('multiple' as const) : ('none' as const),
    selectedKeys: selectionKeys,
    dragAndDropHooks: onReorder ? dragAndDropHooks : undefined,
    onSelectionChange: choose,
  };
  const minimum = (column: DataColumn<T>, i: number) =>
    Math.max(column.minWidth ?? (i === 0 ? 138 : 140), labelWidths[column.id] ?? 0);
  const name = (row: T) => String(columns[0]?.value(row) ?? row.id);
  function value(row: T, c: DataColumn<T>) {
    const raw = c.value(row);
    const text = c.render
      ? c.render(row)
      : typeof raw === 'number' && c.decimals != null
        ? raw.toFixed(c.decimals)
        : raw;
    return c.status ? <Badge tone={c.status(row)}>{text}</Badge> : text;
  }
  function expander(row: T) {
    const show = opened.has(row.id);
    return (
      <Button
        size="small"
        variant="ghost"
        iconOnly
        className="able-DataGrid-expand"
        aria-label={m.detailsFor(name(row))}
        aria-expanded={show}
        onPress={() => {
          const next = toggle(opened, row.id);
          setExpanded(next);
          onExpandedChange?.(next);
        }}
      >
        <Icon name={show ? 'chevron-down' : 'chevron-right'} data-flip="" />
      </Button>
    );
  }
  function primary(row: T) {
    return (
      <Stack gap="xs">
        <div className="able-DataGrid-value">{value(row, columns[0]!)}</div>
        {opened.has(row.id) && details?.(row)}
      </Stack>
    );
  }
  const positions = useMemo(() => new Map(sorted.map((r, i) => [r.id, i])), [sorted]);
  function movers(row: T) {
    const i = positions.get(row.id)!;
    return (
      <Inline gap="none" wrap={false} className="able-DataGrid-movers">
        <Button
          size="small"
          iconOnly
          variant="ghost"
          slot="drag"
          aria-label={m.drag(name(row))}
          isDisabled={!moveEnabled}
        >
          <Icon name="menu" />
        </Button>
        <MenuTrigger>
          <Button size="small" iconOnly variant="ghost" aria-label={m.move(name(row))} isDisabled={!moveEnabled}>
            <Icon name="more" />
          </Button>
          <Popover>
            <Menu
              aria-label={m.move(name(row))}
              onAction={(key) => {
                const down = key === 'down';
                const dest = i + (down ? 1 : -1);
                reorder(new Set([row.id]), sorted[dest]!.id, down);
                if (pagination) setPage(Math.floor(dest / pageSize) + 1);
              }}
            >
              <MenuItem id="up" isDisabled={!i}>
                {m.moveUp}
              </MenuItem>
              <MenuItem id="down" isDisabled={i === sorted.length - 1}>
                {m.moveDown}
              </MenuItem>
            </Menu>
          </Popover>
        </MenuTrigger>
      </Inline>
    );
  }
  const virtual = !pagination && (virtualized ?? rows.length > 200);
  const estimatedListRowHeight = line && line * (columns.length + 1);
  // Virtual DOM siblings can be recycled out of order. Join adjacent selections
  // by their position in the sorted, filtered page, including unmounted rows.
  function joins(row: T) {
    if (!selectable || !ids.has(row.id)) return;
    const index = positions.get(row.id)! - offset;
    const before = visible[index - 1];
    const after = visible[index + 1];
    return {
      'data-join-start': (before && ids.has(before.id)) || undefined,
      'data-join-end': (after && ids.has(after.id)) || undefined,
    };
  }
  const dependencies = [
    ids,
    offset,
    m,
    locale,
    estimatedListRowHeight,
    opened,
    columns,
    details,
    selectable,
    pinned,
    moveEnabled,
    onReorder,
    positions,
    pageSize,
  ];
  const noMatches = () => (
    <EmptyState
      title={m.noResults}
      action={<Button onPress={() => update({ filters: {} })}>{m.clearColumns}</Button>}
    >
      {m.noMatches(
        allColumns
          .filter((c) => filters[c.id])
          .map((c) => c.label + ': ' + filters[c.id])
          .join(', '),
      )}
    </EmptyState>
  );
  const list = (
    <List
      aria-label={label}
      items={visible}
      renderEmptyState={noMatches}
      dependencies={dependencies}
      {...selection}
    >
      {(row) => (
        <ListItem
          {...joins(row)}
          id={row.id}
          textValue={name(row)}
          style={virtual ? { minBlockSize: estimatedListRowHeight } : undefined}
        >
          <Stack className="able-DataGrid-summary">
            <Inline className="able-DataGrid-leading" wrap={false} gap="xs" align="start">
              {details && expander(row)}
              {primary(row)}
              {onReorder && movers(row)}
            </Inline>
            {columns.slice(1).map((c) => (
              <Inline key={c.id} justify="between">
                <span>{c.label}</span>
                {value(row, c)}
              </Inline>
            ))}
          </Stack>
        </ListItem>
      )}
    </List>
  );
  const table = (
    <Table
      className="able-DataGrid-table"
      aria-label={label}
      {...selection}
      sortDescriptor={sorting}
      onSortChange={changeSort}
    >
      <TableHeader className="able-DataGrid-head">
        {selectable && (
          <Column id="selection" aria-label={m.selection} minWidth={selectionWidth} width={selectionWidth}>
            <Checkbox slot="selection" />
          </Column>
        )}
        {details && (
          <Column
            id="expansion"
            aria-label={m.details}
            data-utility=""
            minWidth={selectionWidth}
            width={selectionWidth}
          >
            <span className="able-visually-hidden">{m.details}</span>
          </Column>
        )}
        {columns.map((c, i) => (
          <Column
            key={c.id}
            id={c.id}
            textValue={c.label}
            render={(props) => createElement(virtual ? 'div' : 'th', { ...props, 'aria-label': c.label })}
            isRowHeader={i === 0}
            data-first={i === 0 || undefined}
            allowsSorting={c.sortable}
            width={widths[c.id] == null ? undefined : Math.max(minimum(c, i), widths[c.id]!)}
            minWidth={minimum(c, i)}
            data-number={c.numeric || undefined}
            data-pin={(pinned && i === 0) || undefined}
          >
            {({ sortDirection, sort, allowsSorting }) => (
              <>
                {allowsSorting ? (
                  <SortButton
                    className="able-DataGrid-sort"
                    onPress={() => sort(sortDirection === 'ascending' ? 'descending' : 'ascending')}
                  >
                    {c.label}
                    <Icon
                      size="small"
                      name={
                        sortDirection
                          ? sortDirection === 'ascending'
                            ? 'chevron-up'
                            : 'chevron-down'
                          : 'chevron-expand'
                      }
                    />
                  </SortButton>
                ) : (
                  <span>{c.label}</span>
                )}
                <ColumnOptions {...options} columns={[c]} />
                <ColumnResizer aria-label={m.resize} />
              </>
            )}
          </Column>
        ))}
        {onReorder && (
          <Column
            id="reorder"
            aria-label={m.reorder}
            data-utility=""
            minWidth={reorderWidth}
            width={reorderWidth}
          >
            {m.moveColumn}
          </Column>
        )}
      </TableHeader>
      <TableBody items={visible} renderEmptyState={noMatches} dependencies={dependencies}>
        {(row) => (
          <Row {...joins(row)} id={row.id} textValue={name(row)}>
            {selectable && (
              <Cell>
                <Checkbox slot="selection" />
              </Cell>
            )}
            {details && <Cell data-utility="">{expander(row)}</Cell>}
            {columns.map((c, i) => (
              <Cell key={c.id} data-number={c.numeric || undefined} data-pin={(pinned && i === 0) || undefined}>
                {i === 0 ? (
                  primary(row)
                ) : details ? (
                  <div className="able-DataGrid-value">{value(row, c)}</div>
                ) : (
                  value(row, c)
                )}
              </Cell>
            ))}
            {onReorder && <Cell data-utility="">{movers(row)}</Cell>}
          </Row>
        )}
      </TableBody>
    </Table>
  );
  return (
    <DensityRegion
      {...rest}
      className={cx('able-DataGrid', className)}
      density={compact ? 'compact' : 'regular'}
      data-expandable={!!details || undefined}
      data-bulk={bulk || undefined}
      data-loading={loading || undefined}
      data-virtual={virtual || undefined}
    >
      {loading && (
        <span role="status" className="able-visually-hidden">
          {m.loading(label)}
        </span>
      )}
      <div ref={container} inert={loading}>
        <span className="able-DataGrid-measure" aria-hidden="true">
          <span data-grid-measure="reorder" data-grid-reorder="" />
          {allColumns.map((c) => (
            <span data-grid-measure={c.id} key={c.id}>
              {c.label}
              {c.sortable && <Icon name="chevron-expand" size="small" />}
            </span>
          ))}
        </span>
        {!columns.length ? (
          <ErrorState title={m.noColumns}>{m.chooseColumn}</ErrorState>
        ) : error ? (
          <ErrorState title={m.failed(label)} action={onRetry && <Button onPress={onRetry}>{m.retry}</Button>}>
            {error}
          </ErrorState>
        ) : !rows.length ? (
          <EmptyState
            role="status"
            title={filterSummary ? m.noResults : m.empty(label)}
            action={
              filterSummary ? (
                <Button onPress={onClearFilters} isDisabled={!onClearFilters}>
                  {m.clearAll}
                </Button>
              ) : (
                emptyAction
              )
            }
          >
            {filterSummary && m.noMatches(filterSummary)}
          </EmptyState>
        ) : (
          <>
            {onReorder && (
              <div className="able-DataGrid-help">
                <span className="able-DataGrid-count">
                  <span aria-hidden data-reserve={m.moveHint} />
                  <span>{sorting ? m.sortedHint : m.moveHint}</span>
                </span>
                <Button
                  size="small"
                  variant="ghost"
                  isDisabled={!sorting || !options.onClearSort}
                  onPress={options.onClearSort}
                >
                  {m.customOrder}
                </Button>
                <span className="able-visually-hidden" role="status">
                  {moveMessage}
                </span>
              </div>
            )}
            <div className="able-DataGrid-bar">
              <Inline justify="between" className="able-DataGrid-tools" inert={bulk}>
                <strong>{loading ? m.loading(label) : m.total(sorted.length, label, locale)}</strong>
                {small ? (
                  <Inline gap="xs">
                    {selectable && (
                      <Button data-grid-selection="" size="small" onPress={() => choose('all')}>
                        {pagination ? m.selectPage : m.selectAll}
                      </Button>
                    )}
                    <ColumnOptions {...options} columns={allColumns} mobile />
                  </Inline>
                ) : (
                  <PopoverTrigger
                    onOpenChange={(open) => {
                      if (!open) return;
                      const current: Record<string, number> = {};
                      for (const cell of container.current?.querySelectorAll<HTMLElement>('[role=columnheader]') ??
                        []) {
                        if (cell.dataset.key) current[cell.dataset.key] = cell.offsetWidth;
                      }
                      measure(current);
                    }}
                  >
                    <Button size="small" variant="ghost" iconStart={<Icon name="settings" />}>
                      {m.display}
                    </Button>
                    <Popover>
                      <Stack gap="md" style={{ padding: 'var(--able-space-md)' }}>
                        <Switch
                          labelPosition="start"
                          isSelected={compact}
                          onChange={(v) => update({ density: v ? 'compact' : 'regular' })}
                        >
                          {m.compact}
                        </Switch>
                        {allColumns.map((column, i) => (
                          <Stack key={column.id} gap="xs">
                            {i > 0 && (
                              <Inline justify="between" gap="xs">
                                <Checkbox
                                  isSelected={!hidden.has(column.id)}
                                  onChange={() => update({ hiddenColumns: [...toggle(hidden, column.id)] })}
                                >
                                  {m.showColumn(column.label)}
                                </Checkbox>
                                {allColumns.length > 2 && (
                                  <Inline data-move-column={column.id} gap="none" wrap={false}>
                                    <Button
                                      size="small"
                                      iconOnly
                                      variant="ghost"
                                      aria-label={m.earlier(column.label)}
                                      isDisabled={i === 1}
                                      onPress={(event) => shiftColumn(i, -1, event.target)}
                                    >
                                      <Icon name="chevron-up" />
                                    </Button>
                                    <Button
                                      size="small"
                                      iconOnly
                                      variant="ghost"
                                      aria-label={m.later(column.label)}
                                      isDisabled={i === allColumns.length - 1}
                                      onPress={(event) => shiftColumn(i, 1, event.target)}
                                    >
                                      <Icon name="chevron-down" />
                                    </Button>
                                  </Inline>
                                )}
                              </Inline>
                            )}
                            {!hidden.has(column.id) && (
                              <NumberField
                                size="small"
                                label={m.width(column.label)}
                                minValue={minimum(column, i)}
                                value={widths[column.id] ?? measured[column.id]}
                                onChange={(v) => {
                                  if (Number.isFinite(v)) update({ columnWidths: { ...widths, [column.id]: v } });
                                }}
                              />
                            )}
                          </Stack>
                        ))}
                        <span className="able-visually-hidden" role="status">
                          {columnAnnouncement}
                        </span>
                        <Button slot="close" onPress={() => update({ columnWidths: {} })}>
                          {m.resetWidths}
                        </Button>
                      </Stack>
                    </Popover>
                  </PopoverTrigger>
                )}
              </Inline>
              {selectable && (
                <Inline className="able-DataGrid-bulk" inert={!bulk}>
                  <strong className="able-DataGrid-count">
                    <span aria-hidden data-reserve={m.selected(rows.length, locale)} />
                    <span>{m.selected(ids.size, locale)}</span>
                  </strong>
                  {bulkActions?.(ids, clear)}
                  <Button size="small" data-grid-selection="" variant="ghost" onPress={clear}>
                    {m.clearSelection}
                  </Button>
                </Inline>
              )}
            </div>
            <span role="status" className="able-visually-hidden">
              {m.selected(ids.size, locale)} · {m.total(sorted.length, label, locale)}
            </span>
            {small ? (
              <Stack>
                {virtual ? (
                  <Virtualizer
                    shouldObserveItemSize
                    layout={ListLayout}
                    layoutOptions={{ estimatedRowHeight: estimatedListRowHeight }}
                  >
                    {list}
                  </Virtualizer>
                ) : (
                  list
                )}
              </Stack>
            ) : (
              <ResizableTableContainer
                className="able-DataGrid-scroll"
                onResize={(next) => {
                  const updates: Record<string, number> = {};
                  for (const [key, size] of next)
                    if (typeof size === 'number' && columns.some((c) => c.id === key)) updates[String(key)] = size;
                  update({ columnWidths: { ...widths, ...updates } });
                }}
                render={(props) => <div {...props} role="region" tabIndex={0} aria-label={m.comparison(label)} />}
              >
                {virtual ? (
                  <Virtualizer
                    shouldObserveItemSize
                    layout={GridLayout}
                    layoutOptions={{ estimatedRowHeight: line }}
                  >
                    {table}
                  </Virtualizer>
                ) : (
                  table
                )}
              </ResizableTableContainer>
            )}
            {pagination && (
              <Stack gap="sm" className="able-DataGrid-paging">
                <Inline justify="between">
                  <strong role="status">
                    {m.range(visible.length ? offset + 1 : 0, offset + visible.length, sorted.length, locale)}
                  </strong>
                  <MenuTrigger>
                    <Button size="small" iconEnd={<Icon name="chevron-down" />}>
                      {m.perPage(pageSize, locale)}
                    </Button>
                    <Popover>
                      <Menu
                        aria-label={m.rowsPerPage}
                        selectionMode="single"
                        selectedKeys={[String(pageSize)]}
                        onAction={(key) => {
                          update({ pageSize: Number(key) });
                          setPage(1);
                        }}
                      >
                        {sizes.map((n) => (
                          <MenuItem key={n} id={String(n)}>
                            {m.perPage(n, locale)}
                          </MenuItem>
                        ))}
                      </Menu>
                    </Popover>
                  </MenuTrigger>
                </Inline>
                {selectable && <span>{m.selectionHint}</span>}
                <Pagination
                  aria-label={m.pages(label)}
                  page={currentPage}
                  pageCount={pageCount}
                  onPageChange={setPage}
                />
              </Stack>
            )}
          </>
        )}
      </div>
    </DensityRegion>
  );
}
