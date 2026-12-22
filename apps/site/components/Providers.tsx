'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';
import { DesignContext, I18nProvider, RouterProvider } from '@able.online/design/react';
import { useAppearance, useThemeColors } from '@/lib/appearance';
import { kits } from '@/lib/kits';

export function ThemeColors() {
  const colors = useThemeColors();
  return (['light', 'dark'] as const).map((scheme) => (
    <meta key={scheme} name="theme-color" media={`(prefers-color-scheme: ${scheme})`} data-theme={scheme} content={colors[scheme]} />
  ));
}

/**
 * A page change in a single-page app is silent and leaves focus on a link
 * that may no longer exist. Move it to the new page's content: the next Tab
 * is the first thing there.
 */
function RouteFocus() {
  const pathname = usePathname();
  const from = useRef(pathname);
  useEffect(() => {
    if (from.current === pathname) return;
    from.current = pathname;
    if (!window.location.hash) document.getElementById('main')?.focus({ preventScroll: true });
  }, [pathname]);
  return null;
}

export function Providers({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { language, scheme } = useAppearance();
  return (
    <RouterProvider navigate={(href) => router.push(href)}>
      <I18nProvider locale="en-GB">
        {/* `<html>` already carries the kit; this is for what is portalled out of the page. */}
        <DesignContext kit={kits[language]} scheme={scheme}>
          <RouteFocus />
          {children}
        </DesignContext>
      </I18nProvider>
    </RouterProvider>
  );
}
