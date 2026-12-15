'use client';

import { usePathname } from 'next/navigation';
import { ButtonLink } from '@able.online/design/react';
import { SiteFooter, SiteHeader } from '@able.online/design/marketing';
import { footer, nav, site } from '@/lib/site';
import { AppearanceControls, AppearanceMenu } from './Appearance';
import { Brand } from './Brand';

export function Header() {
  const pathname = usePathname();
  return (
    <SiteHeader
      brand={<Brand />}
      brandLabel="Tarnwell home"
      skipTo="#main"
      items={nav.map((item) => ({ ...item, current: pathname === item.href || pathname.startsWith(`${item.href}/`) }))}
      actions={
        <>
          <AppearanceMenu />
          <ButtonLink href="/sign-in" variant="ghost" size="small">Sign in</ButtonLink>
          <ButtonLink href="/contact" variant="outline" size="small">Request a demo</ButtonLink>
          <AppearanceControls className="tw-Appearance-inline" />
        </>
      }
    />
  );
}

export function Footer() {
  return (
    <SiteFooter
      brand={<Brand />}
      tagline="Cold storage that reports for itself."
      groups={footer}
      legal={`© 2026 ${site.name} Instruments Ltd. A fictional company.`}
    >
      <AppearanceControls />
    </SiteFooter>
  );
}
