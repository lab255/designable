'use client';
import {
  createContext,
  createElement,
  useContext,
  useImperativeHandle,
  type HTMLAttributes,
  type Ref,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type CSSProperties,
  type ReactNode,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type SyntheticEvent,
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
  type DropTarget,
  type DragAndDropOptions,
} from 'react-aria-components';
type DropTargetDelegate = NonNullable<DragAndDropOptions<object>['dropTargetDelegate']>;
import { mergeProps } from 'react-aria/mergeProps';
import { useMergedRef } from '../useMergedRef';
import { useMessages } from '../messages/Messages';
import type { Strings } from '../messages/catalogue';
import { useLocale } from 'react-aria-components';
import { ColumnOptions, type OptionColumn } from './ColumnOptions';
import { isFilterActive, matchesFilter, type DataColumnFilter, type DataGridFilter } from './filters';
export { matchesFilter, isFilterActive, type DataColumnFilter, type DataGridFilter } from './filters';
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
  /** The simple filter in the column's menu. Defaults to `number` for numeric columns,
   * `values` for status columns and `text` otherwise. `date` expects ISO 8601 values. */
  filter?: DataColumnFilter;
  /** The choices of a `values` filter. Defaults to the distinct values in the rows. */
  filterValues?: readonly string[];
}
/** Portable preferences. The identity column stays first and visible. Unknown column IDs
 * are ignored, new columns follow saved ones, and widths are in CSS pixels. */
export interface DataGridViewState {
  hiddenColumns: string[];
  columnWidths: Record<string, number>;
  columnOrder: string[];
  density: 'regular' | 'compact';
  sort?: SortDescriptor;
  /** One simple filter per column ID. A string is "contains". */
  filters: Record<string, DataGridFilter>;
  pageSize: number;
}
export type GridRevealResult =
  | { status: 'shown'; node: HTMLElement }
  | { status: 'hidden'; reason: string; unhide(): void }
  | { status: 'gone'; reason: string };

export interface DataGridHandle {
  /** Reveal a row or one of its cells, returning the filter or hidden column if blocked. */
  reveal(id: string, column?: string): Promise<GridRevealResult>;
}

type RowAttributes = HTMLAttributes<HTMLElement> & { ref?: Ref<HTMLElement> };

// Collection items are cached. Resolve attributes only for mounted DOM rows
// so an inline callback can change without invalidating every cell.
const RowAttributesContext = /* @__PURE__ */ createContext<((id: string) => RowAttributes) | undefined>(undefined);

function GridRow({ as, id, dom }: {
  as: 'tr' | 'div';
  id: string;
  dom: ComponentPropsWithRef<'tr'> | ComponentPropsWithRef<'div'>;
}) {
  const extra = useContext(RowAttributesContext)?.(id);
  const ref = useMergedRef(dom.ref as Ref<HTMLElement>, extra?.ref);
  const props = mergeProps(extra ?? {}, dom);
  // Keep the virtualizer's measured geometry when the host also supplies styles.
  const style = extra?.style ? { ...extra.style, ...dom.style } : dom.style;
  return createElement(as, { ...props, ref, style, className: cx(dom.className, extra?.className) });
}

export interface DataGridProps<T extends { id: string }> extends Omit<ComponentPropsWithRef<'div'>, 'children'> {
  label: string;
  strings?: Strings<'dataGrid'>;
  /** Additional attributes for the row in both table and list layouts. */
  rowProps?: (row: T) => RowAttributes;
  /** Imperative navigation. The regular ref still points to the root element. */
  gridRef?: Ref<DataGridHandle>;
  /** Controlled preferences. Supply the updated snapshot back to the grid on each change.
   * The legacy sort prop takes precedence. Persist custom row order via onReorder. */
  viewState?: Partial<DataGridViewState>;
  /** Initial preferences for an uncontrolled grid. */
  defaultViewState?: Partial<DataGridViewState>;
  onViewStateChange?: (next: DataGridViewState) => void;
  rows: readonly T[];
  /** Keep recently edited rows at their previous positions through filtering and sorting.
   * Supply the full rows collection, and clear these ids when changing the view. */
  retainedRows?: readonly string[];
  columns: readonly DataColumn<T>[];
  /** Row density. The toolbar and help line keep their regular size when views change. */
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
  /** Render only the rows on screen. Defaults to on when more than 200 rows are shown at once,
   * with or without pagination, so a page of 1,000 rows scrolls as smoothly as a short one. */
  virtualized?: boolean;
  /** Enable client pagination. Select all applies to one page. Clear selection clears all pages.
   * The page number can be typed. */
  pagination?: boolean;
  /** The page sizes people can choose from. The first is the default. */
  pageSizeOptions?: readonly number[];
  /** Supply a handler to enable custom ordering. Persist the returned full ordered array.
   * With a filter active, moving a row places it before or after the visible target in
   * the full custom order. Hidden rows keep their relative order. */
  onReorder?: (rows: T[]) => void;
  /** The drag handle of a reorderable grid. `grip` is a dotted handle in the first column; `edge` is a
   * strip along one side of each row, set by `handleSide`. Dots are square in technical kits and round
   * in friendly ones. */
  handle?: 'grip' | 'edge';
  /** Where the `edge` handle runs: down the start of each row (the default), along the top of each card
   * in the narrow list, or down the end of each row. A table row has no top, so `top` puts it at the
   * start there. The strip is a quiet tonal fill with no line between it and the row. */
  handleSide?: 'start' | 'top' | 'end';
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
 * Plain click, Ctrl/Cmd-click and Space toggle one row. Shift-click on a row or its checkbox, and Shift-arrows,
 * extend a range on the current page.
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
      rowProps={undefined}
      rows={placeholders}
      columns={props.columns.map(({ id, label, numeric, sortable, minWidth, filter }, column) => ({
        id,
        label,
        numeric,
        sortable,
        minWidth,
        filter,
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
  retainedRows,
  columns: source,
  gridRef, rowProps,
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
  handle = 'grip',
  handleSide = 'start',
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
  const reorderWidth = labelWidths.reorder ?? selectionWidth;
  const handleWidth = labelWidths.handle ?? selectionWidth;
  const ids = selectedIds ?? selected;
  const opened = expandedIds ?? expanded;

  const bulk = selectable && ids.size > 0;
  const filtered = useMemo(() => {
    const terms = allColumns.flatMap((c) => (isFilterActive(filters[c.id]) ? [{ c, f: filters[c.id]! }] : []));
    return terms.length ? rows.filter((row) => terms.every(({ c, f }) => matchesFilter(c.value(row), f))) : rows;
  }, [rows, filters, allColumns]);
  // What each column's menu offers. Pick lists come from the data unless the column names them.
  const optionColumns = useMemo(() => {
    const collator = new Intl.Collator(locale, { numeric: true });
    return new Map<string, OptionColumn>(
      allColumns.map((c) => {
        const kind = c.filter ?? (c.numeric ? 'number' : c.status ? 'values' : 'text');
        const values =
          kind === 'values'
            ? (c.filterValues ?? [...new Set(rows.map((r) => String(c.value(r))))].sort(collator.compare).slice(0, 50))
            : undefined;
        return [c.id, { id: c.id, label: c.label, sortable: c.sortable, filter: kind, values }];
      }),
    );
  }, [allColumns, rows, locale]);
  const describe = (c: DataColumn<T>) => {
    const f = filters[c.id]!;
    const text =
      typeof f === 'string'
        ? f
        : 'values' in f
          ? m.describeValues(f.values)
          : 'min' in f || 'max' in f
            ? m.describeRange(
                (f as { min?: number }).min?.toLocaleString(locale),
                (f as { max?: number }).max?.toLocaleString(locale),
              )
            : m.describeRange((f as { from?: string }).from, (f as { to?: string }).to);
    return c.label + ': ' + text;
  };
  const ordered = useMemo(() => {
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
  // Keep the last committed order, not a snapshot of the row values. Both
  // layouts, pagination, virtualisation, selection and reveal share this list.
  const previous = useRef<readonly T[]>([]);
  const sorted = useMemo(() => {
    if (!retainedRows?.length || loading) return ordered;
    const held = new Set(retainedRows);
    const latest = new Map(rows.map(row => [row.id, row]));
    const positions = previous.current.length ? previous.current : rows;
    const fixed = new Map<number, T>();
    positions.forEach(({ id }, index) => {
      const row = latest.get(id);
      if (held.has(id) && row) fixed.set(index, row);
    });
    const kept = new Set(fixed.values());
    const moving = ordered.filter(row => !kept.has(row));
    const result: T[] = [];
    let next = 0;
    for (const [index, row] of fixed) {
      while (result.length < index && next < moving.length) result.push(moving[next++]!);
      result.push(row);
    }
    return result.concat(moving.slice(next));
  }, [retainedRows, rows, ordered, loading]);
  useLayoutEffect(() => { if (!loading) previous.current = sorted; }, [loading, sorted]);
  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const offset = pagination ? (currentPage - 1) * pageSize : 0;
  const visible = useMemo(
    () => (pagination ? sorted.slice(offset, offset + pageSize) : sorted),
    [sorted, pagination, offset, pageSize],
  );
  // Virtual rows are the rows on screen, so a long page virtualises as well as a long list.
  const virtual = !loading && (virtualized ?? visible.length > 200);
  const moveEnabled = !!onReorder && !sorting;
  // While a row is dragged by pointer, the other rows slide to where they would land and the
  // dragged row's own slot travels with the target, so the drop is previewed by the rows
  // themselves. Transform only: nothing is laid out again until the drop.
  const drag = useRef<{
    keys: Set<string>;
    order: string[];
    tops: Map<string, number>;
    heights: Map<string, number>;
    target?: string;
    collection: HTMLElement;
  } | null>(null);
  function rowNodes() {
    const nodes = new Map<string, HTMLElement>();
    for (const node of container.current?.querySelectorAll<HTMLElement>('[role=row][data-key]') ?? [])
      nodes.set(node.dataset.key!, node);
    return nodes;
  }
  function settle() {
    drag.current = null;
    container.current?.removeAttribute('data-sliding');
    for (const node of rowNodes().values()) node.style.removeProperty('translate');
  }
  function preview(target: DropTarget) {
    const state = drag.current;
    if (!state || target.type !== 'item') return;
    const signature = target.key + ':' + target.dropPosition;
    if (state.target === signature) return;
    state.target = signature;
    const rest = state.order.filter((id) => !state.keys.has(id));
    const moving = state.order.filter((id) => state.keys.has(id));
    const key = String(target.key);
    const at = state.keys.has(key)
      ? state.order.filter((id, i) => i < state.order.indexOf(moving[0]!) && !state.keys.has(id)).length
      : rest.indexOf(key) + (target.dropPosition === 'after' ? 1 : 0);
    rest.splice(at, 0, ...moving);
    let top = state.tops.get(state.order[0]!) ?? 0;
    const nodes = rowNodes();
    container.current?.setAttribute('data-sliding', '');
    for (const id of rest) {
      const node = nodes.get(id);
      const shift = top - (state.tops.get(id) ?? top);
      if (node) node.style.translate = shift ? '0 ' + shift + 'px' : '';
      top += state.heights.get(id) ?? 0;
    }
  }
  // Drop targets come from where rows were before the slide, so a moving row never moves the target.
  const delegate = useMemo<DropTargetDelegate>(
    () => ({
      getDropTargetFromPoint(_x: number, pointer: number) {
        const state = drag.current;
        if (!state?.order.length) return { type: 'root' } as DropTarget;
        const y = pointer + state.collection.scrollTop;
        let found: DropTarget = { type: 'item', key: state.order[0]!, dropPosition: 'before' };
        for (const id of state.order) {
          const top = state.tops.get(id)!;
          const height = state.heights.get(id)!;
          if (y >= top) found = { type: 'item', key: id, dropPosition: y < top + height / 2 ? 'before' : 'after' };
        }
        preview(found);
        return found;
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  function reorder(keys: Set<string>, target: string, after: boolean) {
    settle();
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
    dropTargetDelegate: virtual ? undefined : delegate,
    onDragStart: (e) => {
      if (virtual) return;
      const nodes = rowNodes();
      const collection = container.current?.querySelector<HTMLElement>('.able-DataGrid-table, .able-List');
      if (!collection) return;
      const origin = collection.getBoundingClientRect().top - collection.scrollTop;
      const tops = new Map<string, number>();
      const heights = new Map<string, number>();
      const order = visible.map((r) => r.id).filter((id) => nodes.has(id));
      for (const id of order) {
        const box = nodes.get(id)!.getBoundingClientRect();
        tops.set(id, box.top - origin);
        heights.set(id, box.height);
      }
      drag.current = { keys: new Set([...e.keys].map(String)), order, tops, heights, collection };
    },
    onDragEnd: settle,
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
    onFilter: (id: string, v: DataGridFilter | undefined) => {
      setPage(1);
      const next = { ...filters };
      if (isFilterActive(v)) next[id] = v;
      else delete next[id];
      update({ filters: next });
    },
    // The narrow dialog clears several columns in a single view update.
    onClearFilters: (columns: string[]) => {
      if (!columns.some((id) => isFilterActive(filters[id]))) return;
      const next = { ...filters };
      for (const id of columns) delete next[id];
      setPage(1);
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
  // A checkbox toggles one row by itself. With Shift held it extends from the last row
  // pressed, as Shift-click on the row does, so a run can be picked from the checkboxes.
  const anchor = useRef<string>(undefined);
  const swallow = useRef(false);
  function rowOf(event: { target: EventTarget | null }) {
    const row = (event.target as Element | null)?.closest?.<HTMLElement>('[role=row][data-key]');
    return row && container.current?.contains(row) ? row : null;
  }
  const rangeSelect = {
    onPointerDownCapture(event: ReactPointerEvent) {
      const row = rowOf(event);
      if (!row || !selectable) return;
      const box = (event.target as Element).closest('.able-Checkbox');
      const from = visible.findIndex((r) => r.id === anchor.current);
      const to = visible.findIndex((r) => r.id === row.dataset.key);
      if (event.shiftKey && box && from >= 0 && to >= 0) {
        event.preventDefault();
        event.stopPropagation();
        swallow.current = true;
        const run = visible.slice(Math.min(from, to), Math.max(from, to) + 1).map((r) => r.id);
        choose(new Set([...pageIds, ...run]));
      } else if (!event.shiftKey) anchor.current = row.dataset.key;
    },
    onKeyDownCapture(event: ReactKeyboardEvent) {
      const row = rowOf(event);
      if (row && event.key === ' ' && !event.shiftKey) anchor.current = row.dataset.key;
    },
    ...Object.fromEntries(
      (['onPointerUpCapture', 'onMouseDownCapture', 'onMouseUpCapture', 'onClickCapture'] as const).map((type) => [
        type,
        (event: SyntheticEvent) => {
          if (!swallow.current) return;
          event.preventDefault();
          event.stopPropagation();
          if (type === 'onClickCapture') swallow.current = false;
        },
      ]),
    ),
  };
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
  /** The row's name, led by its disclosure button so the two read as one unit. */
  function identity(row: T) {
    return details ? (
      <div className="able-DataGrid-identity">
        {expander(row)}
        {primary(row)}
      </div>
    ) : (
      primary(row)
    );
  }
  const positions = useMemo(() => new Map(sorted.map((r, i) => [r.id, i])), [sorted]);
  /** The drag handle: dots drawn with the kit's line cap, so square in technical and round in friendly kits. */
  function grip(row: T) {
    return (
      <Button
        size="small"
        iconOnly
        variant="ghost"
        slot="drag"
        className="able-DataGrid-grip"
        data-handle={handle}
        aria-label={m.drag(name(row))}
        isDisabled={!moveEnabled}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" className="able-Icon able-DataGrid-dots">
          <path
            d={
              handle === 'edge'
                ? small && handleSide === 'top'
                  ? 'M7 12h0M12 12h0M17 12h0'
                  : 'M12 7h0M12 12h0M12 17h0'
                : 'M9 6h0M15 6h0M9 12h0M15 12h0M9 18h0M15 18h0'
            }
          />
        </svg>
      </Button>
    );
  }
  function movers(row: T) {
    const i = positions.get(row.id)!;
    return (
      <Inline gap="none" wrap={false} className="able-DataGrid-movers">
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
  // Ask the current layout for the measured position on each frame. Estimated
  // heights change as rows mount, especially in the narrow list.
  const tableLayout = useMemo(() => new GridLayout(), []);
  const listLayout = useMemo(() => new ListLayout(), []);
  useImperativeHandle(gridRef, () => ({
    async reveal(id, column) {
      const row = rows.find(item => item.id === id);
      if (!row || loading) return { status: 'gone', reason: m.rowGone(id) };
      const blocked = allColumns.filter(c => isFilterActive(filters[c.id]) && !matchesFilter(c.value(row), filters[c.id]!));
      if (blocked.length && !positions.has(id)) return {
        status: 'hidden', reason: m.hiddenBy(blocked.map(c => c.label).join(', ')),
        unhide() {
          const next = { ...filters };
          for (const c of blocked) delete next[c.id];
          update({ filters: next });
        },
      };
      if (column && hidden.has(column)) return {
        status: 'hidden', reason: m.columnHidden(allColumns.find(c => c.id === column)!.label),
        unhide: () => update({ hiddenColumns: [...hidden].filter(key => key !== column) }),
      };
      if (column && !columns.some(c => c.id === column)) return { status: 'gone', reason: m.unavailable };
      const index = positions.get(id)!;
      if (pagination) setPage(1 + Math.floor(index / pageSize));
      const start = performance.now();
      do {
        await new Promise(requestAnimationFrame);
        const port = container.current?.querySelector<HTMLElement>('.able-DataGrid-scroll, .able-List');
        if (!port) break;
        const element = rowNodes().get(id);
        const node = column ? element?.querySelector<HTMLElement>(`[data-grid-column="${CSS.escape(column)}"]`) : element;
        if (node) {
          node.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
          // The list owns focus by row. Set its focused key before moving to
          // the labelled value or recycling can send focus to the first item.
          if (small && column && element) {
            element.focus({ preventScroll: true });
            await new Promise(requestAnimationFrame);
            if (element.dataset.key !== id || !node.isConnected) continue;
          }
          node.focus({ preventScroll: true });
          return { status: 'shown', node };
        }
        if (port.scrollHeight > port.clientHeight) {
          const rect = (small ? listLayout : tableLayout).getLayoutInfo(id)?.rect;
          const fraction = pagination ? (index % pageSize) / pageSize : index / sorted.length;
          port.scrollTop = (rect ? rect.y + rect.height / 2 : fraction * port.scrollHeight) - port.clientHeight / 2;
        }
      } while (performance.now() - start < 1000);
      return { status: 'gone', reason: m.unavailable };
    },
  }));
  const attributes = useMemo(() => rowProps && ((id: string) => {
    const index = positions.get(id);
    return index == null ? {} : rowProps(sorted[index]!);
  }), [rowProps, sorted, positions]);
  const dependencies = [
    !!rowProps,
    virtual,
    gridRef,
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
          .filter((c) => isFilterActive(filters[c.id]))
          .map(describe)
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
          render={rowProps ? dom => <GridRow as="div" id={row.id} dom={dom} /> : undefined}
          style={virtual ? { minBlockSize: estimatedListRowHeight } : undefined}
          {...joins(row)}
          id={row.id}
          textValue={name(row)}
        >
          <Stack className="able-DataGrid-summary">
            <Inline data-grid-column={columns[0]?.id} tabIndex={gridRef ? -1 : undefined} className="able-DataGrid-leading" wrap={false} gap="xs" align="start">
              {onReorder && handle === 'grip' && grip(row)}
              {details && expander(row)}
              {primary(row)}
              {onReorder && movers(row)}
            </Inline>
            {onReorder && handle === 'edge' && grip(row)}
            {columns.slice(1).map((c) => (
              <Inline key={c.id} data-grid-column={c.id} tabIndex={gridRef ? -1 : undefined} justify="between">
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
        {onReorder && !(handle === 'edge' && handleSide === 'end') && (
          <Column
            id="handle"
            aria-label={m.reorder}
            data-utility=""
            data-handle={handle}
            minWidth={handleWidth}
            width={handleWidth}
          >
            <span className="able-visually-hidden">{m.reorder}</span>
          </Column>
        )}
        {selectable && (
          <Column id="selection" aria-label={m.selection} minWidth={selectionWidth} width={selectionWidth}>
            <Checkbox slot="selection" />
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
                {optionColumns.get(c.id)!.filter || c.sortable ? (
                  <ColumnOptions {...options} columns={[optionColumns.get(c.id)!]} />
                ) : null}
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
            <span className="able-visually-hidden">{m.moveColumn}</span>
          </Column>
        )}
        {onReorder && handle === 'edge' && handleSide === 'end' && (
          <Column
            id="handle"
            aria-label={m.reorder}
            data-utility=""
            data-handle={handle}
            minWidth={handleWidth}
            width={handleWidth}
          >
            <span className="able-visually-hidden">{m.reorder}</span>
          </Column>
        )}
      </TableHeader>
      <TableBody items={visible} renderEmptyState={noMatches} dependencies={dependencies}>
        {(row) => (
          <Row
            {...joins(row)}
            render={rowProps ? dom => <GridRow as={virtual ? 'div' : 'tr'} id={row.id} dom={dom} /> : undefined}
            id={row.id}
            textValue={name(row)}
          >
            {onReorder && !(handle === 'edge' && handleSide === 'end') && (
              <Cell data-utility="" data-handle={handle}>
                {grip(row)}
              </Cell>
            )}
            {selectable && (
              <Cell data-selection-cell="">
                <Checkbox slot="selection" />
              </Cell>
            )}
            {columns.map((c, i) => (
              <Cell key={c.id} data-grid-column={c.id} data-number={c.numeric || undefined} data-pin={(pinned && i === 0) || undefined}>
                {i === 0 ? (
                  identity(row)
                ) : details ? (
                  <div className="able-DataGrid-value">{value(row, c)}</div>
                ) : (
                  value(row, c)
                )}
              </Cell>
            ))}
            {onReorder && <Cell data-utility="">{movers(row)}</Cell>}
            {onReorder && handle === 'edge' && handleSide === 'end' && (
              <Cell data-utility="" data-handle={handle}>
                {grip(row)}
              </Cell>
            )}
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
      data-reorderable={(!!onReorder && moveEnabled) || undefined}
      data-handle={onReorder ? handle : undefined}
      data-handle-side={onReorder && handle === 'edge' ? handleSide : undefined}
      data-bulk={bulk || undefined}
      data-loading={loading || undefined}
      data-virtual={virtual || undefined}
    >
      {loading && (
        <span role="status" className="able-visually-hidden">
          {m.loading(label)}
        </span>
      )}
      <div ref={container} inert={loading} {...rangeSelect}>
        <span className="able-DataGrid-measure" aria-hidden="true">
          <span data-grid-measure="reorder" data-grid-reorder="" />
          <span data-grid-measure="handle" data-grid-handle={handle} />
          {allColumns.map((c) => (
            <span data-grid-measure={c.id} key={c.id} data-first={c.id === columns[0]?.id || undefined}>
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
              <div className="able-DataGrid-help" data-able-density="regular">
                <span className="able-DataGrid-count">
                  <span aria-hidden data-reserve={m.moveHint} />
                  <span aria-hidden data-reserve={m.sortedHint} />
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
            {/* A saved view changes row density. Keep the toolbar in place. */}
            <DensityRegion density="regular" className="able-DataGrid-bar">
              <Inline justify="between" className="able-DataGrid-tools" inert={bulk}>
                <strong>{loading ? m.loading(label) : m.total(sorted.length, label, locale)}</strong>
                {small ? (
                  <Inline gap="xs">
                    {selectable && (
                      <Button data-grid-selection="" size="small" onPress={() => choose('all')}>
                        {pagination ? m.selectPage : m.selectAll}
                      </Button>
                    )}
                    <ColumnOptions {...options} columns={allColumns.map((c) => optionColumns.get(c.id)!)} mobile />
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
            </DensityRegion>
            <span role="status" className="able-visually-hidden">
              {m.selected(ids.size, locale)} · {m.total(sorted.length, label, locale)}
            </span>
            <RowAttributesContext.Provider value={attributes}>
              {small ? (
                <Stack>
                  {virtual ? (
                    <Virtualizer
                      shouldObserveItemSize
                      layout={listLayout}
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
                      layout={tableLayout}
                      layoutOptions={{ estimatedRowHeight: line }}
                    >
                      {table}
                    </Virtualizer>
                  ) : (
                    table
                  )}
                </ResizableTableContainer>
              )}
            </RowAttributesContext.Provider>
            {pagination && (
              <div className="able-DataGrid-paging" data-narrow={small || undefined}>
                <strong role="status" className="able-DataGrid-range">
                  {m.range(visible.length ? offset + 1 : 0, offset + visible.length, sorted.length, locale)}
                </strong>
                <Pagination
                  aria-label={m.pages(label)}
                  page={currentPage}
                  pageCount={pageCount}
                  onPageChange={setPage}
                  pageInput
                />
                <span className="able-DataGrid-perPage">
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
                </span>
              </div>
            )}
          </>
        )}
      </div>
    </DensityRegion>
  );
}
