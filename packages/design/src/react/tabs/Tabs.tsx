'use client';

import type { ComponentPropsWithRef } from 'react';
import { Tabs as Root, TabList as List, Tab as Item, TabPanel as Panel } from 'react-aria-components';
import { rx } from '../shared';

export interface TabsProps extends ComponentPropsWithRef<typeof Root> {
  /**
   * How the tabs are drawn.
   * - `underline` (default): text tabs over a rule; the selected one is underlined.
   * - `pill`: button tabs at the kit's control radius; the selected one is filled.
   *   Use above content that has no frame of its own, such as a list or a chart.
   * - `attached`: folder tabs. Each is rounded on its outer edge, and the selected
   *   one joins the framed panel below it (or beside it, when vertical). Use when
   *   the panel is a distinct surface, such as settings or a code sample.
   *
   * Every variant works in both orientations and scrolls when the tabs overflow.
   * Corners follow the kit, so technical kits stay square.
   */
  variant?: 'underline' | 'pill' | 'attached';
}
export type TabListProps<T extends object = object> = ComponentPropsWithRef<typeof List<T>>;
export type TabProps = ComponentPropsWithRef<typeof Item>;
export type TabPanelProps = ComponentPropsWithRef<typeof Panel>;

/** Switch between related views. Arrow keys activate tabs unless keyboardActivation is manual. */
export function Tabs({ variant = 'underline', className, ...rest }: TabsProps) {
  return <Root {...rest} data-variant={variant} className={rx('able-Tabs', className)} />;
}

/** Name the group here with aria-label or aria-labelledby. */
export function TabList<T extends object>({ className, ...rest }: TabListProps<T>) {
  return <List {...rest} className={rx('able-TabList', className)} />;
}

/** Match its id to the corresponding TabPanel. */
export function Tab({ className, ...rest }: TabProps) {
  return <Item {...rest} className={rx('able-Tab', className)} />;
}

/** Text panels share their intrinsic width. Set shouldForceMount on richer
 * panels to measure them together when keeping inactive children mounted is safe. */
export function TabPanel({ className, ...rest }: TabPanelProps) {
  return <Panel shouldForceMount={typeof rest.children === 'string'} {...rest} className={rx('able-TabPanel', className)} />;
}
