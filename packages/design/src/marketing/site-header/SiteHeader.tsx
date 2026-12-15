'use client';

import { useEffect, useRef, type ComponentPropsWithRef, type MouseEvent, type ReactNode } from 'react';
import { Link } from 'react-aria-components';
import { Button } from '../../react/button/Button';
import { DialogTrigger } from '../../react/dialog/Dialog';
import { Icon } from '../../react/icon/Icon';
import { useMessages } from '../../react/messages/Messages';
import type { Strings } from '../../react/messages/catalogue';
import { cx } from '../../react/shared';
import { Sheet } from '../../react/sheet/Sheet';
import { hasScrollTimelines } from '../motion/driver';
import { useMergedRef } from '../shared';

export interface SiteNavItem {
  label: string;
  href: string;
  /** Marks the page the visitor is on. */
  current?: boolean;
}

export interface SiteHeaderProps extends Omit<ComponentPropsWithRef<'header'>, 'children'> {
  /** The logo or wordmark. It links home. */
  brand: ReactNode;
  /** Where the brand links to. */
  brandHref?: string;
  /** The home link's accessible name, when the brand is not text: "Meridian home". */
  brandLabel?: string;
  /** The primary navigation. Keep it to five or fewer. */
  items?: readonly SiteNavItem[];
  /**
   * Buttons at the far edge: sign in, the call to action. On a narrow
   * screen they move into the menu.
   */
  actions?: ReactNode;
  /** Stay at the top of the viewport while the page scrolls. On by default. */
  sticky?: boolean;
  /** Adds a "skip to content" link as the first stop for keyboard users. Pass the id of your main landmark: `"#main"`. */
  skipTo?: string;
  skipLabel?: string;
  /** The name of the navigation landmark. */
  navLabel?: string;
  /** The name of the menu button and of the menu it opens. */
  menuLabel?: string;
  closeLabel?: string;
  /** Translate what this one says itself. For a whole app, pass `messages` to the `DesignProvider`. */
  strings?: Strings<'siteHeader'>;
}

/**
 * The bar at the top of a marketing site: brand, navigation, actions.
 *
 * It is clear at the top of the page and gains a translucent ground, with
 * a rule (or a shadow, in kits with depth) once content scrolls under it.
 * When there is no room for the navigation it collapses into a menu
 * button; the menu is a `Sheet`, so focus stays inside it, Escape closes it
 * and focus returns to the button. It responds to its own width, not the
 * window's.
 */
export function SiteHeader({
  brand,
  brandHref = '/',
  brandLabel,
  items = [],
  actions,
  sticky = true,
  skipTo,
  skipLabel,
  navLabel: ownNavLabel,
  menuLabel: ownMenuLabel,
  closeLabel,
  strings,
  className,
  ref,
  ...rest
}: SiteHeaderProps) {
  const m = useMessages('siteHeader', strings);
  const navLabel = ownNavLabel ?? m.nav;
  const menuLabel = ownMenuLabel ?? m.menu;
  const own = useRef<HTMLElement>(null);

  // Without scroll timelines, a listener says when the page is at the top.
  useEffect(() => {
    const el = own.current;
    if (!el || !sticky || hasScrollTimelines(el)) return;
    const update = () => {
      if (window.scrollY < 4) el.dataset.atTop = '';
      else delete el.dataset.atTop;
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => {
      window.removeEventListener('scroll', update);
      delete el.dataset.atTop;
    };
  }, [sticky]);

  return (
    <header {...rest} ref={useMergedRef(own, ref)} className={cx('able-SiteHeader', className)} data-sticky={sticky || undefined}>
      {skipTo != null && <a href={skipTo} className="able-SiteHeader-skip">{skipLabel ?? m.skip}</a>}
      <div className="able-SiteHeader-bar">
        <Link href={brandHref} aria-label={brandLabel} className="able-SiteHeader-brand">
          {brand}
        </Link>
        {items.length > 0 && (
          <nav aria-label={navLabel} className="able-SiteHeader-nav">
            <ul className="able-SiteHeader-list">
              {items.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} aria-current={item.current ? 'page' : undefined} className="able-SiteHeader-link">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
        {actions != null && <div className="able-SiteHeader-actions">{actions}</div>}
        <DialogTrigger>
          <Button variant="outline" size="small" iconOnly aria-label={menuLabel} className="able-SiteHeader-toggle">
            <Icon name="menu" />
          </Button>
          <Sheet title={menuLabel} closeLabel={closeLabel ?? m.closeMenu} className="able-SiteHeader-menu">
            {({ close }) => (
              <>
                {items.length > 0 && (
                  <nav aria-label={navLabel}>
                    <ul className="able-SiteHeader-menu-list">
                      {items.map((item) => (
                        <li key={item.href}>
                          <Link href={item.href} aria-current={item.current ? 'page' : undefined} className="able-SiteHeader-menu-link" onPress={close}>
                            <span>{item.label}</span>
                            <Icon name="arrow-right" data-flip="" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </nav>
                )}
                {actions != null && (
                  // Following an action's link leaves the menu, as following a page's link does.
                  <div className="able-SiteHeader-menu-actions" onClick={(event: MouseEvent) => (event.target as Element).closest('a') && close()}>
                    {actions}
                  </div>
                )}
              </>
            )}
          </Sheet>
        </DialogTrigger>
      </div>
    </header>
  );
}
