'use client';

import { createContext, useContext, type ReactNode } from 'react';

const ContainerContext = createContext<HTMLElement | null>(null);

export interface OverlayContainerProps {
  /** The element overlays are put in. `null`, as a ref starts out, means the end of the page. */
  container: HTMLElement | null;
  children?: ReactNode;
}

/**
 * Puts the popovers, menus, dialogs and tooltips opened inside it in an
 * element of your choosing, not at the end of the page. Use it inside a dialog
 * from another library: that dialog hides and disables everything outside
 * itself, and an overlay at the end of the page would be outside.
 *
 * Overlays keep their own kit and level. `overflow: hidden` on the container
 * clips them, and a transform on it confines a dialog opened inside to it.
 */
export function OverlayContainer({ container, children }: OverlayContainerProps) {
  return <ContainerContext.Provider value={container}>{children}</ContainerContext.Provider>;
}

/** Where the nearest `OverlayContainer` wants overlays, as a prop for React Aria's. */
export function useOverlayContainer(): { UNSTABLE_portalContainer?: HTMLElement } {
  const container = useContext(ContainerContext);
  return container ? { UNSTABLE_portalContainer: container } : {};
}
