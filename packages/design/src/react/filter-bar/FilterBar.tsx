'use client';
import { useRef, type ComponentPropsWithRef } from 'react';
import { Button } from '../button/Button';
import { Icon } from '../icon/Icon';
import { Inline } from '../layout/Layout';
import { Menu, MenuItem, MenuTrigger } from '../menu/Menu';
import { Popover } from '../popover/Popover';
import { cx } from '../shared';
export type FilterValues = Record<string, string>;
export interface FilterBarProps extends Omit<ComponentPropsWithRef<'div'>, 'onChange'> {
  filters: readonly { label: string; options: readonly string[] }[];
  value: FilterValues;
  onChange: (value: FilterValues) => void;
  views?: readonly { name: string; value: FilterValues }[];
  onSave?: (value: FilterValues) => void;
}
/** Controlled choice filters. Saved views replace the entire set. Persist the values in the page URL. */
export function FilterBar({
  filters,
  value,
  onChange,
  views,
  onSave,
  children,
  className,
  ...rest
}: FilterBarProps) {
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const entries = Object.entries(value);
  const saved = views?.find(
    (view) => Object.keys(view.value).length === entries.length && entries.every(([k, v]) => view.value[k] === v),
  );
  function remove(label?: string) {
    buttons.current.get(label ?? filters[0]?.label ?? '')?.focus();
    onChange(label ? Object.fromEntries(entries.filter(([key]) => key !== label)) : {});
  }
  return (
    <Inline role="group" aria-label="Filters" {...rest} className={cx('able-FilterBar', className)}>
      {children}
      {filters.map(({ label, options }) => (
        <MenuTrigger key={label}>
          <Button
            ref={(node) => {
              if (node) buttons.current.set(label, node);
              else buttons.current.delete(label);
            }}
            iconEnd={<Icon name="chevron-down" />}
          >
            {label}
          </Button>
          <Popover>
            <Menu
              aria-label={label}
              selectionMode="single"
              selectedKeys={value[label] ? [value[label]!] : []}
              onAction={(key) => onChange({ ...value, [label]: String(key) })}
            >
              {options.map((option) => (
                <MenuItem key={option} id={option}>
                  {option}
                </MenuItem>
              ))}
            </Menu>
          </Popover>
        </MenuTrigger>
      ))}
      {views?.length ? (
        <MenuTrigger>
          <Button
            aria-label={saved ? 'Saved views, ' + saved.name : 'Saved views'}
            iconStart={<Icon name="bookmark" />}
          >
            {saved?.name ?? 'Saved views'}
          </Button>
          <Popover>
            <Menu
              aria-label="Saved views"
              onAction={(key) => onChange(views.find((view) => view.name === key)!.value)}
            >
              {views.map((view) => (
                <MenuItem key={view.name} id={view.name}>
                  {view.name}
                </MenuItem>
              ))}
            </Menu>
          </Popover>
        </MenuTrigger>
      ) : null}
      {onSave && <Button onPress={() => onSave(value)}>Save view</Button>}
      <Inline className="able-FilterBar-applied">
        {entries.map(([key, v]) => (
          <Button
            key={key}
            className="able-FilterBar-token"
            size="small"
            variant="soft"
            aria-label={'Remove ' + key + ': ' + v}
            iconEnd={<Icon name="close" />}
            onPress={() => remove(key)}
          >
            {key}: {v}
          </Button>
        ))}
        {!!entries.length && (
          <Button variant="ghost" onPress={() => remove()}>
            Clear all
          </Button>
        )}
        <span role="status">{entries.length ? entries.length + ' applied' : 'No filters'}</span>
      </Inline>
    </Inline>
  );
}
