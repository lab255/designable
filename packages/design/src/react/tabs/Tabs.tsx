'use client';

import type { ComponentPropsWithRef } from 'react';
import { Tabs as Root, TabList as List, Tab as Item, TabPanel as Panel } from 'react-aria-components';
import { rx } from '../shared';

export type TabsProps = ComponentPropsWithRef<typeof Root>;
export type TabListProps<T extends object = object> = ComponentPropsWithRef<typeof List<T>>;
export type TabProps = ComponentPropsWithRef<typeof Item>;
export type TabPanelProps = ComponentPropsWithRef<typeof Panel>;

/** Switch between related views. Arrow keys activate tabs unless keyboardActivation is manual. */
export function Tabs({ className, ...rest }: TabsProps) {
  return <Root {...rest} className={rx('able-Tabs', className)} />;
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
