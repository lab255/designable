'use client';

import type { ComponentPropsWithRef, ReactNode } from 'react';
import { GridList, GridListItem } from 'react-aria-components';
import { Checkbox } from '../checkbox/Checkbox';
import { Icon } from '../icon/Icon';
import { useKit } from '../provider/DesignProvider';
import { rx } from '../shared';

export type ListProps<T extends object = object> = ComponentPropsWithRef<typeof GridList<T>>;
export interface ListItemProps<T extends object = object> extends Omit<ComponentPropsWithRef<typeof GridListItem<T>>, 'children'> {
  children: ReactNode;
}

/** A named list of rows. Use arrows or type ahead to move and Space to toggle selection. */
export function List<T extends object>({ className, ...rest }: ListProps<T>) {
  const customRow = useKit().web.rowHeight !== undefined;
  return <GridList {...rest} data-row-height={customRow || undefined} className={rx('able-List', className)} />;
}

/** Multiple selection uses a checkbox, single selection a trailing check. Provide textValue for rich rows. */
export function ListItem<T extends object>({ children, textValue, className, ...rest }: ListItemProps<T>) {
  return (
    <GridListItem {...rest} textValue={textValue ?? (typeof children === 'string' ? children : undefined)}
      className={rx('able-ListItem', className)}>
      {({ isSelected, selectionMode }) => (
        <>
          {selectionMode === 'multiple' && <Checkbox slot="selection" />}
          {children}
          {selectionMode === 'single' && <span className="able-ListItem-mark">{isSelected && <Icon name="check" />}</span>}
        </>
      )}
    </GridListItem>
  );
}
