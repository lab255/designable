'use client';
import { useMessages } from '../messages/Messages';
import type { Strings } from '../messages/catalogue';
import { useLocale } from 'react-aria-components';
import { useRef, type ComponentPropsWithRef } from 'react';
import { Button } from '../button/Button';
import { Icon } from '../icon/Icon';
import { Inline } from '../layout/Layout';
import { Menu, MenuItem, MenuTrigger } from '../menu/Menu';
import { Popover } from '../popover/Popover';
import { cx } from '../shared';
export type FilterValues = Record<string, string>;
export interface FilterBarProps extends Omit<ComponentPropsWithRef<'div'>, 'onChange'> {
  strings?: Strings<'filterBar'>;
  filters: readonly { label: string; options: readonly string[] }[];
  value: FilterValues;
  onChange: (value: FilterValues) => void;
  views?: readonly { name: string; value: FilterValues }[];
  onSave?: (value: FilterValues) => void;
}
/**
 * Controlled choice filters. Saved views replace the entire set. Persist the values in the page URL.
 *
 * Two rows that keep their shape. The first holds the filter menus (and any
 * `children`, such as a search field) and never changes size: the saved-view
 * button is as wide as its longest name. The second is always there, at the
 * height of a small control, so applying the first filter or clearing the last
 * moves nothing below. It starts with the count (tabular figures, sized for
 * the widest count) and "Clear all", which is hidden but keeps its place when
 * nothing is applied; the removable tokens follow, so adding or removing one
 * only moves the tokens after it.
 */
export function FilterBar({
  filters,
  value,
  onChange,
  views,
  onSave,
  children,
  className,
  strings,
  ...rest
}: FilterBarProps) {
  const m = useMessages('filterBar', strings);
  const { locale } = useLocale();
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const entries = Object.entries(value);
  const saved = views?.find(
    (view) => Object.keys(view.value).length === entries.length && entries.every(([k, v]) => view.value[k] === v),
  );
  function remove(label?: string) {
    buttons.current.get(label ?? filters[0]?.label ?? '')?.focus();
    onChange(label ? Object.fromEntries(entries.filter(([key]) => key !== label)) : {});
  }
  const savedLabels = [m.saved, ...(views ?? []).map((view) => view.name)];
  return (
    <div role="group" aria-label={m.filters} {...rest} className={cx('able-FilterBar', className)}>
      <Inline className="able-FilterBar-controls">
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
            <Button aria-label={saved ? m.activeView(saved.name) : m.saved} iconStart={<Icon name="bookmark" />}>
              <span className="able-FilterBar-reserve">
                {savedLabels.map((name) => (
                  <span key={name} aria-hidden="true">
                    {name}
                  </span>
                ))}
                <span>{saved?.name ?? m.saved}</span>
              </span>
            </Button>
            <Popover>
              <Menu
                aria-label={m.saved}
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
        {onSave && <Button onPress={() => onSave(value)}>{m.save}</Button>}
      </Inline>
      <div className="able-FilterBar-applied">
        <span className="able-FilterBar-summary">
          <span className="able-FilterBar-reserve able-FilterBar-count">
            <span aria-hidden="true">{m.applied(0, locale)}</span>
            <span aria-hidden="true">{m.applied(Math.max(1, filters.length), locale)}</span>
            <span role="status">{m.applied(entries.length, locale)}</span>
          </span>
          <Button
            variant="ghost"
            size="small"
            className="able-FilterBar-clear"
            data-hidden={entries.length ? undefined : true}
            onPress={() => remove()}
          >
            {m.clear}
          </Button>
        </span>
        <span className="able-FilterBar-tokens">
          {entries.map(([key, v]) => (
            <Button
              key={key}
              className="able-FilterBar-token"
              size="small"
              variant="soft"
              aria-label={m.remove(key, v)}
              iconEnd={<Icon name="close" />}
              onPress={() => remove(key)}
            >
              {key}: {v}
            </Button>
          ))}
        </span>
      </div>
    </div>
  );
}
