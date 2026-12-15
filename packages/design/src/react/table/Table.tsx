'use client';

import { useContext } from 'react';
import type { ComponentPropsWithRef, CSSProperties, ReactNode } from 'react';
import {
  Table as Root, TableHeader as Header, Row as TableRow, Column as TableColumn,
  Cell as TableCell, Collection, TableStateContext, composeRenderProps, useTableOptions,
} from 'react-aria-components';
import { Checkbox } from '../checkbox/Checkbox';
import { Icon } from '../icon/Icon';
import { rx } from '../shared';

export { TableBody, type CellProps, type TableBodyProps, type SortDescriptor } from 'react-aria-components';

export interface TableProps extends ComponentPropsWithRef<typeof Root> {
  dense?: boolean;
  stickyHeader?: boolean;
  maxHeight?: CSSProperties['maxBlockSize'];
}

/**
 * A keyboard-navigable data grid. Supply one row header, a name and stable row ids.
 * Arrows move focus, Space selects, and Enter on a sortable header requests a new
 * sortDescriptor. Render the rows in that order, locally or from the server.
 */
export function Table({ className, dense, stickyHeader, maxHeight, ...rest }: TableProps) {
  return (
    <div className="able-Table-scroll" style={{ maxBlockSize: maxHeight }}>
      <Root {...rest} data-dense={dense || undefined} data-sticky={stickyHeader || undefined}
        className={rx('able-Table', className)} />
    </div>
  );
}

export type TableHeaderProps<T extends object = object> = ComponentPropsWithRef<typeof Header<T>>;

/** Adds the select-all column when multiple selection is enabled. */
export function TableHeader<T extends object>({ columns, children, dependencies, ...rest }: TableHeaderProps<T>) {
  const { selectionMode } = useTableOptions();
  return (
    <Header {...rest}>
      {selectionMode === 'multiple' && (
        <TableColumn className="able-Table-select" aria-label="Selection">
          <SelectAll />
        </TableColumn>
      )}
      <Collection items={columns} dependencies={dependencies}>{children}</Collection>
    </Header>
  );
}

function SelectAll() {
  const state = useContext(TableStateContext);
  return state?.collection.size ? <Checkbox slot="selection" /> : null;
}

export interface ColumnProps extends Omit<ComponentPropsWithRef<typeof TableColumn>, 'children'> {
  children: ReactNode;
  /** Align the heading and every value in this column. Use end for numbers. */
  align?: 'start' | 'end';
}

/** Set allowsSorting to reserve a sort indicator. Mark a descriptive column isRowHeader. */
export function Column({ children, align, ...rest }: ColumnProps) {
  return (
    <TableColumn data-align={align} textValue={typeof children === 'string' ? children : undefined} {...rest}>
      {({ allowsSorting, sortDirection }) => (
        <span className="able-Table-label">
          {children}
          {allowsSorting && <Icon size="small" name={sortDirection === 'descending' ? 'chevron-down' : 'chevron-up'} />}
        </span>
      )}
    </TableColumn>
  );
}

/** Cells follow the alignment of their column, including when the selection column is present. */
export function Cell({ children, ...rest }: ComponentPropsWithRef<typeof TableCell>) {
  return (
    <TableCell {...rest}>
      {composeRenderProps(children, (content, { columnIndex, isSelected }) => (
        <CellContent index={columnIndex ?? 0} selected={isSelected}>{content}</CellContent>
      ))}
    </TableCell>
  );
}

function CellContent({ index, selected, children }: { index: number; selected: boolean; children: ReactNode }) {
  const state = useContext(TableStateContext);
  const columns = state?.collection.columns;
  const trailing = state?.selectionManager.selectionMode === 'single' && index === (columns?.length ?? 0) - 1;
  const end = columns?.[index]?.props['data-align'] === 'end';
  if (!end && !trailing) return children;
  return (
    <div className="able-Table-value" data-align={end ? 'end' : undefined}>
      {children}
      {trailing && <span className="able-Table-mark">{selected && <Icon name="check" />}</span>}
    </div>
  );
}

export type RowProps<T extends object = object> = ComponentPropsWithRef<typeof TableRow<T>>;

/** A record in the grid. Multi-select tables supply the first cell automatically. */
export function Row<T extends object>({ className, children, columns, dependencies, ...rest }: RowProps<T>) {
  const { selectionMode } = useTableOptions();
  return (
    <TableRow {...rest} className={rx('able-Table-row', className)}>
      {selectionMode === 'multiple' && <TableCell className="able-Table-select"><Checkbox slot="selection" /></TableCell>}
      <Collection items={columns} dependencies={dependencies}>{children}</Collection>
    </TableRow>
  );
}
