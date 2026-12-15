'use client';
import { useLayoutEffect, useMemo, useRef, useState, type ComponentPropsWithRef, type ReactNode } from 'react';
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
  TableLayout,
  ListLayout,
  type SortDescriptor,
  type Selection,
} from 'react-aria-components';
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
import { Skeleton } from '../skeleton/Skeleton';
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
export interface DataGridProps<T extends { id: string }> extends Omit<ComponentPropsWithRef<'div'>, 'children'> {
  label: string;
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
 * Space selects a row. Enter on a column heading sorts. Use the column separator to resize with arrows.
 * The first column names the row. Supply decimals for fixed precision. */
export function DataGrid<T extends { id: string }>({
  label,
  rows,
  columns: allColumns,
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
  error,
  onRetry,
  filterSummary,
  onClearFilters,
  emptyAction,
  className,
  ...rest
}: DataGridProps<T>) {
  const [hidden, setHidden] = useState(new Set<string>());
  const columns = useMemo(
    () => allColumns.filter((column, i) => !i || !hidden.has(column.id)),
    [allColumns, hidden],
  );
  const [compact, setCompact] = useState<boolean>();
  const [selected, setSelected] = useState(new Set<string>());
  const [expanded, setExpanded] = useState(new Set<string>());
  const [order, setOrder] = useState<SortDescriptor>();
  const [widths, setWidths] = useState<Record<string, number>>({});
  const [measured, measure] = useState<Record<string, number>>({});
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
  const ids = selectedIds ?? selected;
  const opened = expandedIds ?? expanded;
  const sorting = sort ?? order;
  const bulk = selectable && ids.size > 0;
  const sorted = useMemo(() => {
    const column = columns.find((c) => c.id === sorting?.column);
    if (!column) return rows;
    const collator = new Intl.Collator(undefined, { numeric: true });
    return [...rows].sort((a, b) => {
      const x = column.value(a),
        y = column.value(b);
      return (
        (sorting?.direction === 'descending' ? -1 : 1) *
        (typeof x === 'number' && typeof y === 'number' ? x - y : collator.compare(String(x), String(y)))
      );
    });
  }, [rows, columns, sorting]);
  function changeSort(next: SortDescriptor) {
    setOrder(next);
    onSortChange?.(next);
  }
  function choose(keys: Selection) {
    const next = new Set(ids);
    for (const row of rows) next.delete(row.id);
    for (const key of keys === 'all' ? rows.map((r) => r.id) : keys) next.add(String(key));
    const fromHeader = container.current?.querySelector('.able-DataGrid-head')?.contains(document.activeElement);
    setSelected(next);
    onSelectionChange?.(next);
    if (fromHeader || (keys === 'all' && small))
      requestAnimationFrame(() =>
        container.current?.querySelector<HTMLElement>('.able-DataGrid-bulk button')?.focus(),
      );
  }
  function clear() {
    setSelected(new Set());
    onSelectionChange?.(new Set());
    container.current?.querySelector<HTMLElement>('[role=row][data-key]')?.focus();
  }
  const selection = {
    selectionMode: selectable ? ('multiple' as const) : ('none' as const),
    selectedKeys: ids,
    onSelectionChange: choose,
  };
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
  function primary(row: T) {
    const show = opened.has(row.id);
    return (
      <Stack gap="xs">
        <Inline wrap={false}>
          {details ? (
            <Button
              size="small"
              variant="ghost"
              className="able-DataGrid-expand"
              iconStart={<Icon name={show ? 'chevron-down' : 'chevron-right'} data-flip="" />}
              aria-label={'Details for ' + name(row)}
              aria-expanded={show}
              onPress={() => {
                const next = toggle(opened, row.id);
                setExpanded(next);
                onExpandedChange?.(next);
              }}
            >
              {value(row, columns[0]!)}
            </Button>
          ) : (
            <strong>{value(row, columns[0]!)}</strong>
          )}
        </Inline>
        {show && details?.(row)}
      </Stack>
    );
  }
  const virtual = rows.length > 200;
  const dependencies = [opened, columns, details, selectable, pinned];
  const list = (
    <List aria-label={label} items={sorted} dependencies={dependencies} {...selection}>
      {(row) => (
        <ListItem id={row.id} textValue={name(row)}>
          <Stack className="able-DataGrid-summary">
            {primary(row)}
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
          <Column id="selection" aria-label="Selection" minWidth={selectionWidth} width={selectionWidth}>
            <Checkbox slot="selection" />
          </Column>
        )}
        {columns.map((c, i) => (
          <Column
            key={c.id}
            id={c.id}
            textValue={c.label}
            isRowHeader={i === 0}
            data-first={i === 0 || undefined}
            allowsSorting={c.sortable && !bulk}
            width={widths[c.id]}
            minWidth={c.minWidth ?? (i === 0 ? 138 : 140)}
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
                <ColumnResizer aria-label="Resize" />
              </>
            )}
          </Column>
        ))}
      </TableHeader>
      <TableBody items={sorted} dependencies={dependencies}>
        {(row) => (
          <Row id={row.id} textValue={name(row)}>
            {selectable && (
              <Cell>
                <Checkbox slot="selection" />
              </Cell>
            )}
            {columns.map((c, i) => (
              <Cell key={c.id} data-number={c.numeric || undefined} data-pin={(pinned && i === 0) || undefined}>
                {i === 0 ? primary(row) : details ? (
                  <div className="able-DataGrid-value">{value(row, c)}</div>
                ) : value(row, c)}
              </Cell>
            ))}
          </Row>
        )}
      </TableBody>
    </Table>
  );
  return (
    <div
      {...rest}
      className={cx('able-DataGrid', className)}
      data-able-density={compact == null ? density : compact ? 'compact' : 'regular'}
      data-expandable={!!details || undefined}
      data-bulk={bulk || undefined}
      data-virtual={virtual || undefined}
    >
      <div ref={container}>
        <span className="able-DataGrid-measure" aria-hidden="true" />
        {!columns.length ? (
          <ErrorState title="No columns configured">Choose a column to identify each row.</ErrorState>
        ) : loading ? (
          <Stack role="status">
            Loading {label}…
            {[100, 84, 96, 78, 88].map((w) => (
              <Skeleton key={w} variant="block" style={{ inlineSize: w + '%' }} />
            ))}
          </Stack>
        ) : error ? (
          <ErrorState
            title={'Couldn’t load ' + label}
            action={onRetry && <Button onPress={onRetry}>Try again</Button>}
          >
            {error}
          </ErrorState>
        ) : !rows.length ? (
          <EmptyState
            role="status"
            title={filterSummary ? 'No results' : 'No ' + label + ' yet'}
            action={
              filterSummary ? (
                <Button onPress={onClearFilters} isDisabled={!onClearFilters}>
                  Clear all
                </Button>
              ) : (
                emptyAction
              )
            }
          >
            {filterSummary && 'No matches for ' + filterSummary}
          </EmptyState>
        ) : (
          <>
            {!small && !bulk && (
              <Inline justify="between" className="able-DataGrid-tools">
                <strong role="status">
                  {rows.length.toLocaleString()} {label}
                </strong>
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
                    Display
                  </Button>
                  <Popover>
                    <Stack gap="md" style={{ padding: 'var(--able-space-md)' }}>
                      <Switch
                        labelPosition="start"
                        isSelected={compact ?? density === 'compact'}
                        onChange={setCompact}
                      >
                        Compact rows
                      </Switch>
                      {allColumns.map((column, i) => (
                        <Stack key={column.id} gap="xs">
                          {i > 0 && (
                            <Checkbox
                              isSelected={!hidden.has(column.id)}
                              onChange={() => setHidden(toggle(hidden, column.id))}
                            >
                              Show {column.label}
                            </Checkbox>
                          )}
                          {!hidden.has(column.id) && (
                            <NumberField
                              size="small"
                              label={column.label + ' (px)'}
                              minValue={column.minWidth ?? (i === 0 ? 138 : 140)}
                              value={widths[column.id] ?? measured[column.id]}
                              onChange={(v) => {
                                if (Number.isFinite(v)) setWidths((old) => ({ ...old, [column.id]: v }));
                              }}
                            />
                          )}
                        </Stack>
                      ))}
                      <Button slot="close" onPress={() => setWidths({})}>
                        Reset widths
                      </Button>
                    </Stack>
                  </Popover>
                </PopoverTrigger>
              </Inline>
            )}
            {bulk && (
              <Inline className="able-DataGrid-bulk">
                <strong role="status">{ids.size} selected</strong>
                {bulkActions?.(ids, clear)}
                <Button variant="ghost" onPress={clear}>
                  Clear selection
                </Button>
              </Inline>
            )}
            {small ? (
              <Stack>
                {!bulk && (
                  <Inline>
                    {selectable && (
                      <Button size="small" onPress={() => choose('all')}>
                        Select all
                      </Button>
                    )}
                    {columns.some((c) => c.sortable) && (
                      <MenuTrigger>
                        <Button size="small" iconEnd={<Icon name="chevron-down" />}>
                          Sort
                          {sorting
                            ? ' · ' + columns.find((c) => c.id === sorting.column)?.label + ' ' + sorting.direction
                            : ''}
                        </Button>
                        <Popover>
                          <Menu
                            aria-label="Sort by"
                            onAction={(key) =>
                              changeSort({
                                column: key,
                                direction:
                                  sorting?.column === key && sorting.direction === 'ascending'
                                    ? 'descending'
                                    : 'ascending',
                              })
                            }
                          >
                            {columns
                              .filter((c) => c.sortable)
                              .map((c) => (
                                <MenuItem key={c.id} id={c.id}>
                                  {c.label}
                                </MenuItem>
                              ))}
                          </Menu>
                        </Popover>
                      </MenuTrigger>
                    )}
                  </Inline>
                )}
                {virtual ? (
                  <Virtualizer
                    shouldObserveItemSize
                    layout={ListLayout}
                    layoutOptions={{ estimatedRowHeight: line && line * (columns.length + 1) }}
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
                  for (const [key, size] of next) if (typeof size === 'number') updates[String(key)] = size;
                  setWidths(updates);
                }}
                render={(props) => (
                  <div {...props} role="region" tabIndex={0} aria-label={label + ' comparison'} />
                )}
              >
                {virtual ? (
                  <Virtualizer
                    shouldObserveItemSize
                    layout={GridLayout}
                    layoutOptions={{ estimatedRowHeight: line, headingHeight: bulk ? 0 : undefined }}
                  >
                    {table}
                  </Virtualizer>
                ) : (
                  table
                )}
              </ResizableTableContainer>
            )}
          </>
        )}
      </div>
    </div>
  );
}
