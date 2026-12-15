import type { ComponentPropsWithRef } from 'react';
import { cx } from '../shared';

export interface SettingListProps extends ComponentPropsWithRef<'div'> {
  /** Names the group for assistive technology. Use `aria-labelledby` when a visible heading names it. */
  'aria-label'?: string;
}

/**
 * Settings as rows in one bordered group: put the label at the start of each
 * row and its control at the far edge. Pass `Switch` elements with
 * `labelPosition="start"`; the whole row becomes the switch's target. Any
 * other child gets the same row padding and rule, so a row with a button or
 * a value sits on the same rhythm.
 */
export function SettingList({ className, ...rest }: SettingListProps) {
  return <div role="group" {...rest} className={cx('able-SettingList', className)} />;
}
