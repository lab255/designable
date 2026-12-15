'use client';

import type { ReactNode } from 'react';
import { cx } from '../shared';
import { ToggleButton, ToggleButtonGroup } from '../toggle-button/ToggleButton';

export interface PresetListItem {
  id: string | number;
  label: ReactNode;
  isDisabled?: boolean;
}

export interface PresetListProps {
  /** Names the list for assistive technology. */
  'aria-label': string;
  items: PresetListItem[];
  /** The one that matches the value now, if any. */
  current?: string | number | null;
  onAction: (id: string | number) => void;
  className?: string;
}

/** Ready-made answers beside a calendar. One tab stop; arrow keys move, Enter applies. */
export function PresetList({ items, current, onAction, className, ...label }: PresetListProps) {
  return (
    <ToggleButtonGroup
      {...label}
      className={cx('able-PresetList', className)}
      variant="ghost"
      orientation="vertical"
      selectionMode="single"
      selectedKeys={current == null ? [] : [current]}
    >
      {items.map(({ id, label: text, isDisabled }) => (
        <ToggleButton key={id} id={id} isDisabled={isDisabled} onPress={() => onAction(id)}>{text}</ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}
