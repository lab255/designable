'use client';

import type { ComponentPropsWithRef, ReactNode } from 'react';
import { Link } from 'react-aria-components';
import { Container } from '../../react/layout/Layout';
import { cx } from '../../react/shared';

export interface FooterLink {
  label: string;
  href: string;
}

export interface FooterGroup {
  title: string;
  links: readonly FooterLink[];
}

export interface SiteFooterProps extends Omit<ComponentPropsWithRef<'footer'>, 'children'> {
  /** The logo or wordmark. */
  brand: ReactNode;
  /** A line under the brand: what the company does. */
  tagline?: ReactNode;
  /** Columns of links. Each is a navigation landmark named by its title. */
  groups?: readonly FooterGroup[];
  /** The line at the very bottom: copyright, registration. */
  legal?: ReactNode;
  /** Links beside the legal line: privacy, terms. */
  legalLinks?: readonly FooterLink[];
  /** Anything else for the bottom row: a status badge, a scheme switch. */
  children?: ReactNode;
}

/**
 * The end of the page: the brand, columns of links, and the legal line.
 * Link columns are separate navigation landmarks, each named by its
 * heading, so they can be jumped to and told apart.
 */
export function SiteFooter({ brand, tagline, groups = [], legal, legalLinks = [], className, children, ...rest }: SiteFooterProps) {
  return (
    <footer {...rest} className={cx('able-Section', 'able-SiteFooter', className)} data-tone="plain" data-width="regular">
      <Container className="able-SiteFooter-inner">
        <div className="able-SiteFooter-top">
          <div className="able-SiteFooter-about">
            <div className="able-SiteFooter-brand">{brand}</div>
            {tagline != null && <p className="able-SiteFooter-tagline">{tagline}</p>}
          </div>
          {groups.length > 0 && (
            <div className="able-SiteFooter-groups">
              {groups.map((group) => (
                <nav key={group.title} aria-label={group.title} className="able-SiteFooter-group">
                  <h2 className="able-SiteFooter-heading">{group.title}</h2>
                  <ul className="able-SiteFooter-links">
                    {group.links.map((link) => (
                      <li key={link.href + link.label}>
                        <Link href={link.href} className="able-SiteFooter-link">{link.label}</Link>
                      </li>
                    ))}
                  </ul>
                </nav>
              ))}
            </div>
          )}
        </div>
        {(legal != null || legalLinks.length > 0 || children != null) && (
          <div className="able-SiteFooter-bottom">
            {legal != null && <p className="able-SiteFooter-legal">{legal}</p>}
            {legalLinks.length > 0 && (
              <ul className="able-SiteFooter-legal-links">
                {legalLinks.map((link) => (
                  <li key={link.href + link.label}>
                    <Link href={link.href} className="able-SiteFooter-link">{link.label}</Link>
                  </li>
                ))}
              </ul>
            )}
            {children != null && <div className="able-SiteFooter-extra">{children}</div>}
          </div>
        )}
      </Container>
    </footer>
  );
}
