'use client';
import { useId, useState } from 'react';
import { CheckboxContext, CheckboxFieldContext, Dialog, type Key, type SortDescriptor } from 'react-aria-components';
import { parseDate, type CalendarDate } from '@internationalized/date';
import { Button } from '../button/Button';
import { SearchField } from '../search-field/SearchField';
import { NumberField } from '../number-field/NumberField';
import { DateField } from '../date-field/DateField';
import { Checkbox, CheckboxGroup } from '../checkbox/Checkbox';
import { Select } from '../select/Select';
import { ListBoxItem } from '../listbox/ListBox';
import { ToggleButton, ToggleButtonGroup } from '../toggle-button/ToggleButton';
import { Icon } from '../icon/Icon';
import { Stack } from '../layout/Layout';
import { Popover, PopoverTrigger } from '../popover/Popover';
import { isFilterActive, type DataColumnFilter, type DataGridFilter } from './filters';

import type { MessageCatalogue } from '../messages/catalogue';

export interface OptionColumn {
  id: string;
  label: string;
  sortable?: boolean;
  filter: DataColumnFilter;
  /** The choices for a `values` filter. */
  values?: readonly string[];
}
interface Options {
  messages: MessageCatalogue['dataGrid'];
  columns: readonly OptionColumn[];
  filters: Record<string, DataGridFilter>;
  onFilter: (id: string, value: DataGridFilter | undefined) => void;
  onClearFilters: (ids: string[]) => void;
  sort?: SortDescriptor;
  onSort: (next: SortDescriptor) => void;
  /** Without it, a sort can be changed but not removed. */
  onClearSort?: () => void;
  mobile?: boolean;
}
type Direction = SortDescriptor['direction'];

/** Ascending and descending as one two-segment control. Pressing the chosen one again removes the sort. */
function SortRow({
  label,
  direction,
  onChange,
  canClear,
  messages: m,
  isDisabled,
}: {
  label: string;
  direction?: Direction;
  onChange: (next?: Direction) => void;
  canClear: boolean;
  messages: Options['messages'];
  isDisabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="able-DataGrid-sortRow">
      <span id={id} className="able-DataGrid-menuLabel" aria-hidden="true">
        {m.sortLabel}
      </span>
      <ToggleButtonGroup
        aria-label={m.sortColumn(label)}
        selectionMode="single"
        disallowEmptySelection={!canClear}
        isDisabled={isDisabled}
        size="small"
        selectedKeys={direction ? [direction] : []}
        onSelectionChange={(keys) => onChange([...keys][0] as Direction | undefined)}
      >
        <ToggleButton id="ascending" iconStart={<Icon name="arrow-up" />}>
          {m.ascending}
        </ToggleButton>
        <ToggleButton id="descending" iconStart={<Icon name="arrow-down" />}>
          {m.descending}
        </ToggleButton>
      </ToggleButtonGroup>
    </div>
  );
}

const date = (value?: string): CalendarDate | null => {
  try {
    return value ? parseDate(value) : null;
  } catch {
    return null;
  }
};

/** The one simple filter that suits the column's values. */
function FilterControl({
  column: c,
  value,
  onChange,
  messages: m,
  heading,
}: {
  column: OptionColumn;
  value?: DataGridFilter;
  onChange: (next: DataGridFilter | undefined) => void;
  messages: Options['messages'];
  heading: string;
}) {
  return (
    <div role="group" aria-label={m.filter(c.label)} className="able-DataGrid-filter">
      <span className="able-DataGrid-menuLabel" aria-hidden="true">
        {heading}
      </span>
      <FilterInput column={c} value={value} onChange={onChange} messages={m} />
    </div>
  );
}
function FilterInput({
  column: c,
  value,
  onChange,
  messages: m,
}: {
  column: OptionColumn;
  value?: DataGridFilter;
  onChange: (next: DataGridFilter | undefined) => void;
  messages: Options['messages'];
}) {
  if (c.filter === 'values') {
    const chosen = value && typeof value === 'object' && 'values' in value ? value.values : [];
    return (
      <CheckboxGroup
        aria-label={m.filter(c.label)}
        value={[...chosen]}
        onChange={(values) => onChange(values.length ? { values } : undefined)}
        className="able-DataGrid-values"
      >
        {(c.values ?? []).map((v) => (
          <Checkbox key={v} value={v}>
            {v}
          </Checkbox>
        ))}
      </CheckboxGroup>
    );
  }
  if (c.filter === 'number') {
    const range = value && typeof value === 'object' && !('values' in value) ? (value as { min?: number; max?: number }) : {};
    const set = (patch: { min?: number; max?: number }) => {
      const next = { ...range, ...patch };
      onChange(Number.isFinite(next.min) || Number.isFinite(next.max) ? next : undefined);
    };
    return (
      <div className="able-DataGrid-bounds">
        <NumberField
          size="small"
          hideStepper
          label={m.min}
          value={range.min ?? NaN}
          onChange={(v) => set({ min: Number.isFinite(v) ? v : undefined })}
        />
        <NumberField
          size="small"
          hideStepper
          label={m.max}
          value={range.max ?? NaN}
          onChange={(v) => set({ max: Number.isFinite(v) ? v : undefined })}
        />
      </div>
    );
  }
  if (c.filter === 'date') {
    const range = value && typeof value === 'object' && !('values' in value) ? (value as { from?: string; to?: string }) : {};
    const set = (patch: { from?: string; to?: string }) => {
      const next = { ...range, ...patch };
      onChange(next.from || next.to ? next : undefined);
    };
    return (
      <div className="able-DataGrid-bounds">
        <DateField
          size="small"
          label={m.from}
          value={date(range.from)}
          onChange={(d) => set({ from: d?.toString() })}
        />
        <DateField size="small" label={m.to} value={date(range.to)} onChange={(d) => set({ to: d?.toString() })} />
      </div>
    );
  }
  return (
    <SearchField
      size="small"
      aria-label={m.filter(c.label)}
      placeholder={m.contains}
      clearLabel={m.clearSearch}
      value={typeof value === 'string' ? value : ''}
      onChange={(v) => onChange(v || undefined)}
    />
  );
}

/** One compact menu per column: a sort row, then the column's simple filter. The narrow list puts every column in one. */
export function ColumnOptions({ messages: m, columns, filters, onFilter, onClearFilters, sort, onSort, onClearSort, mobile }: Options) {
  const [open, setOpen] = useState(false);
  const active = columns.some((c) => isFilterActive(filters[c.id]));
  const label = mobile ? m.sortFilter : m.options(columns[0]!.label);
  const sortable = columns.filter((c) => c.sortable);
  const filterable = columns.filter((c) => c.filter);
  // The narrow menu picks the column first, then the direction.
  const [mobileColumn, setMobileColumn] = useState<Key | null>(sort?.column ?? sortable[0]?.id ?? null);
  const sortColumn = mobile ? mobileColumn : columns[0]!.id;
  const direction = sort?.column === sortColumn ? sort?.direction : undefined;
  function changeDirection(next?: Direction) {
    if (sortColumn == null) return;
    if (next) onSort({ column: sortColumn, direction: next });
    else onClearSort?.();
  }
  const filtersShown = filterable.some((c) => isFilterActive(filters[c.id]));
  return (
    <PopoverTrigger isOpen={open} onOpenChange={setOpen}>
      <Button
        className="able-DataGrid-options"
        size="small"
        variant={active ? 'soft' : mobile ? 'outline' : 'ghost'}
        aria-label={active ? m.filtered(label) : label}
        iconOnly={!mobile}
        data-filtered={active || undefined}
      >
        {mobile ? m.sortFilter : <Icon name="filter" />}
      </Button>
      <Popover placement="bottom start">
        <Dialog aria-label={label} className="able-DataGrid-dialog">
          {/* The menu opens from a table header: drop the table's selection-checkbox slots. */}
          <CheckboxContext.Provider value={null}>
          <CheckboxFieldContext.Provider value={null}>
          <Stack gap="md">
            {mobile && sortable.length > 0 && (
              <Select
                size="small"
                label={m.sortBy}
                selectedKey={mobileColumn}
                onSelectionChange={(key) => {
                  setMobileColumn(key);
                  if (key != null && sort?.direction) onSort({ column: key, direction: sort.direction });
                }}
              >
                {sortable.map((c) => (
                  <ListBoxItem key={c.id} id={c.id}>
                    {c.label}
                  </ListBoxItem>
                ))}
              </Select>
            )}
            {(mobile ? sortable.length > 0 : columns[0]!.sortable) && (
              <SortRow
                label={mobile ? m.sortBy : columns[0]!.label}
                direction={direction}
                canClear={!!onClearSort}
                onChange={changeDirection}
                messages={m}
                isDisabled={sortColumn == null}
              />
            )}
            {filterable.map((c) => (
              <FilterControl
                key={c.id}
                column={c}
                value={filters[c.id]}
                onChange={(v) => onFilter(c.id, v)}
                messages={m}
                heading={mobile ? m.filter(c.label) : m.filterLabel}
              />
            ))}
            <div className="able-DataGrid-menuActions">
              {filterable.length > 0 && (
                <Button
                  size="small"
                  variant="ghost"
                  isDisabled={!filtersShown}
                  data-reserved={!filtersShown || undefined}
                  onPress={() => onClearFilters(filterable.map((c) => c.id))}
                >
                  {mobile || filterable.length > 1 ? m.clearFilters : m.clearFilter}
                </Button>
              )}
              <Button size="small" onPress={() => setOpen(false)}>
                {m.done}
              </Button>
            </div>
          </Stack>
          </CheckboxFieldContext.Provider>
          </CheckboxContext.Provider>
        </Dialog>
      </Popover>
    </PopoverTrigger>
  );
}
