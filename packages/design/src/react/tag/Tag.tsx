'use client';

import type { ComponentPropsWithRef, ReactNode } from 'react';
import { Button, Tag as Item, TagGroup as Group, TagList } from 'react-aria-components';
import { Icon } from '../icon/Icon';
import { cx, rx } from '../shared';

export type TagGroupProps = Omit<ComponentPropsWithRef<typeof Group>, 'children'> & { children: ReactNode };
export interface TagProps extends Omit<ComponentPropsWithRef<typeof Item>, 'children'> {
  children: ReactNode;
}

/** A named set of chips. Arrow keys move, Space selects, and Backspace removes when onRemove is provided. */
export function TagGroup({ className, children, ...rest }: TagGroupProps) {
  return (
    <Group {...rest} className={cx('able-TagGroup', className)}>
      <TagList className="able-TagGroup-list">{children}</TagList>
    </Group>
  );
}

/** A selectable or removable label inside TagGroup. Supply textValue for a non-text child. */
export function Tag({ children, textValue, className, ...rest }: TagProps) {
  return (
    <Item {...rest} textValue={textValue ?? (typeof children === 'string' ? children : undefined)}
      className={rx('able-Tag', className)}>
      {({ allowsRemoving, isSelected, selectionMode }) => (
        <>
          {selectionMode !== 'none' && (
            <span className="able-Tag-mark" style={{ visibility: isSelected ? undefined : 'hidden' }}><Icon name="check" size="small" /></span>
          )}
          {children}
          {allowsRemoving && <Button slot="remove" className="able-Tag-remove"><Icon name="close" /></Button>}
        </>
      )}
    </Item>
  );
}

export { Tag as Chip, type TagProps as ChipProps };
