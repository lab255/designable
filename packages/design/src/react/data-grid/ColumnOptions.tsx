'use client';
import { useState } from 'react';
import { Dialog, type SortDescriptor } from 'react-aria-components';
import { Button } from '../button/Button';
import { SearchField } from '../search-field/SearchField';
import { Icon } from '../icon/Icon';
import { Stack } from '../layout/Layout';
import { Popover, PopoverTrigger } from '../popover/Popover';

import type { MessageCatalogue } from '../messages/catalogue';

interface Options {
  messages: MessageCatalogue['dataGrid'];
  columns: readonly { id: string; label: string; sortable?: boolean }[];
  filters: Record<string, string>;
  onFilter: (id: string, value: string) => void;
  sort?: SortDescriptor;
  onSort: (next: SortDescriptor) => void;
  onClearSort?: () => void;
  mobile?: boolean;
}
/** The narrow list uses the same controls as the desktop column header. */
export function ColumnOptions({
  messages: m,
  columns,
  filters,
  onFilter,
  sort,
  onSort,
  onClearSort,
  mobile,
}: Options) {
  const [open, setOpen] = useState(false);
  const active = columns.some((c) => filters[c.id]);
  const label = mobile ? m.sortFilter : m.options(columns[0]!.label);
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
        {mobile ? m.sortFilter : <Icon name={active ? 'search' : 'filter'} />}
      </Button>
      <Popover placement="bottom start">
        <Dialog aria-label={label} className="able-DataGrid-dialog">
          <Stack gap="md">
            {onClearSort && (
              <Button
                size="small"
                onPress={() => {
                  onClearSort();
                  setOpen(false);
                }}
              >
                {m.customOrder}
              </Button>
            )}
            {columns.map((c) => (
              <Stack gap="xs" key={c.id}>
                <SearchField
                  size="small"
                  label={m.filter(c.label)}
                  placeholder={m.contains}
                  clearLabel={m.clearSearch}
                  value={filters[c.id] ?? ''}
                  onChange={(v) => onFilter(c.id, v)}
                />
                {c.sortable &&
                  (['ascending', 'descending'] as const).map((direction) => (
                    <Button
                      key={direction}
                      size="small"
                      variant={sort?.column === c.id && sort.direction === direction ? 'soft' : 'ghost'}
                      aria-pressed={sort?.column === c.id && sort.direction === direction}
                      aria-label={m.sort(c.label, direction)}
                      iconStart={<Icon name={direction === 'ascending' ? 'chevron-up' : 'chevron-down'} />}
                      onPress={() => {
                        onSort({ column: c.id, direction });
                        setOpen(false);
                      }}
                    >
                      {m[direction]}
                    </Button>
                  ))}
              </Stack>
            ))}
            <Button size="small" onPress={() => setOpen(false)}>
              {m.done}
            </Button>
          </Stack>
        </Dialog>
      </Popover>
    </PopoverTrigger>
  );
}
