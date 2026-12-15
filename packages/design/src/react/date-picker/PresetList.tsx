'use client';

import { useState, type ReactNode } from 'react';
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
  /** Take focus when it appears, on the current item or else the first. */
  autoFocus?: boolean;
  className?: string;
}

/** Ready-made answers beside a calendar. One tab stop; arrow keys move, Enter applies. */
export function PresetList({ items, current, onAction, autoFocus, className, ...label }: PresetListProps) {
  const start = items.find(({ id }) => id === current) ?? items.find(({ isDisabled }) => !isDisabled);
  // Only when it opens: choosing another later must not call focus back.
  const [first] = useState(start?.id);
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
        <ToggleButton key={id} id={id} autoFocus={autoFocus && id === first} isDisabled={isDisabled} onPress={() => onAction(id)}>{text}</ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}
