'use client';

import { useLayoutEffect, useRef, useState, type ComponentPropsWithRef, type ReactNode } from 'react';
import { Button } from '../button/Button';
import { Icon } from '../icon/Icon';
import { DialogTrigger } from '../dialog/Dialog';
import { Sheet } from '../sheet/Sheet';
import { SidebarDismiss } from '../sidebar/Sidebar';
import { cx } from '../shared';

export interface AppShellProps extends Omit<ComponentPropsWithRef<'div'>, 'title'> {
  /** Page title in the compact navigation bar. */
  title?: ReactNode;
  sidebar: ReactNode;
  inspector?: ReactNode;
  navigationLabel?: string;
  inspectorLabel?: string;
}

/**
 * A split workspace with one main landmark. Panels move into modal drawers
 * as the workspace narrows. Escape returns focus to the corresponding opener.
 */
export function AppShell({
  title, sidebar, inspector, navigationLabel = 'Navigation', inspectorLabel = 'Inspector',
  className, children, ...rest
}: AppShellProps) {
  const tools = useRef<HTMLDivElement>(null);
  // Resolve both wide and compact layouts before paint, including the
  // collection commit for the sidebar and main content.
  const [compact, setCompact] = useState<boolean>();
  // The container query controls layout. Only mount one copy of each panel,
  // even when resizing with a drawer open.
  useLayoutEffect(() => {
    const node = tools.current!;
    const measure = () => setCompact(node.getClientRects().length > 0);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node.parentElement!);
    return () => observer.disconnect();
  }, []);
  return (
    <div {...rest} className={cx('able-AppShell', className)} data-inspector={inspector != null || undefined}>
      <div className="able-AppShell-tools" ref={tools}>
        {compact && (
          <>
            <DialogTrigger>
              <Button variant="ghost" iconOnly aria-label={navigationLabel}><Icon name="menu" /></Button>
              <Sheet title={navigationLabel} edge="start">
                {({ close }) => <SidebarDismiss.Provider value={close}>{sidebar}</SidebarDismiss.Provider>}
              </Sheet>
            </DialogTrigger>
            <span className="able-AppShell-title">{title}</span>
            {inspector != null && (
              <DialogTrigger>
                <Button variant="ghost" iconOnly aria-label={inspectorLabel}><Icon name="settings" /></Button>
                <Sheet title={inspectorLabel}>{inspector}</Sheet>
              </DialogTrigger>
            )}
          </>
        )}
      </div>
      <div className="able-AppShell-split">
        {!compact && <div className="able-AppShell-sidebar">{sidebar}</div>}
        <main className="able-AppShell-main">{children}</main>
        {!compact && inspector != null && <aside aria-label={inspectorLabel} className="able-AppShell-inspector">{inspector}</aside>}
      </div>
    </div>
  );
}
