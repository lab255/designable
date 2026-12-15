'use client';

import { useLayoutEffect, useState, type ComponentPropsWithRef } from 'react';
import { Breadcrumbs as Trail, Breadcrumb as Item } from 'react-aria-components';
import { Icon } from '../icon/Icon';
import { cx, rx } from '../shared';

export type BreadcrumbsProps<T extends object = object> = ComponentPropsWithRef<typeof Trail<T>>;
export type BreadcrumbProps = ComponentPropsWithRef<typeof Item>;

/** A path back through parent pages. The final Link is the current page and skips Tab. */
export function Breadcrumbs<T extends object>({ className, ...rest }: BreadcrumbsProps<T>) {
  // Flush the registered items before paint, including a second line of links.
  const [, registered] = useState(false);
  useLayoutEffect(() => registered(true), []);
  return <Trail {...rest} className={cx('able-Breadcrumbs', className)} />;
}

/** Wrap one Link per level. The separator follows reading direction. */
export function Breadcrumb({ children, className, ...rest }: BreadcrumbProps) {
  return (
    <Item {...rest} className={rx('able-Breadcrumb', className)}>
      {state => (
        <>
          {typeof children === 'function' ? children(state) : children}
          {!state.isCurrent && <Icon name="chevron-right" size="small" data-flip="" />}
        </>
      )}
    </Item>
  );
}
