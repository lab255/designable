'use client';

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { ButtonContext, PopoverContext, useSlottedContext, type PressEvent } from 'react-aria-components';

const ContainerContext = /* @__PURE__ */ createContext<HTMLElement | null>(null);

export function hostDialog(container: Element) {
  const dialog = container.closest('[role="dialog"], [role="alertdialog"], dialog');
  return dialog?.matches('.able-Dialog') ? null : dialog;
}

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
 *
 * In a foreign dialog, pointer starts on Able popup triggers and on
 * menu and option rows in this subtree bubble to the host's dismissal
 * handler. Ancestor `onPointerDown` handlers can also receive these presses.
 */
export function OverlayContainer({ container, children }: OverlayContainerProps) {
  return <ContainerContext.Provider value={container}>{children}</ContainerContext.Provider>;
}

// Scope the exception to the actual button of MenuTrigger or PopoverTrigger.
// React Aria omits aria-haspopup on DialogTrigger (our PopoverTrigger), and
// aria-expanded alone would match unrelated disclosures in the same dialog.
export function OverlayTriggerButton({ children }: { children: ReactNode }) {
  const container = useContext(ContainerContext);
  const popup = useSlottedContext(PopoverContext);
  const buttons = useContext(ButtonContext);
  const triggers = useMemo(() => {
    if (!container || !popup || !buttons || 'slots' in buttons) return buttons;
    return {
      ...buttons,
      onPressStart(event: PressEvent) {
        if (event.target === popup.triggerRef?.current &&
          (popup.trigger === 'DialogTrigger' || event.target.matches('[aria-haspopup]:not([aria-haspopup="false"])'))) {
          continuePointerDown(event, container);
        }
        if ('onPressStart' in buttons) buttons.onPressStart?.(event);
      },
    };
  }, [buttons, container, popup]);
  return <ButtonContext.Provider value={triggers}>{children}</ButtonContext.Provider>;
}

/** Where the nearest `OverlayContainer` wants overlays, as a prop for React Aria's. */
export function useOverlayContainer(): { UNSTABLE_portalContainer?: HTMLElement } {
  const container = useContext(ContainerContext);
  return container ? { UNSTABLE_portalContainer: container } : {};
}

/**
 * A host dismissable layer records presses inside it in capture and clears the
 * flag at document bubble. Swallowing pointerdown leaves the flag set, so the
 * next press on the scrim looks like an inside press. Only let the start
 * through, never the action or a keyboard event.
 */
function continuePointerDown(event: PressEvent, container: HTMLElement) {
  if (event.pointerType !== 'keyboard' && event.pointerType !== 'virtual' && hostDialog(container)) {
    event.continuePropagation();
  }
}

// Select and ComboBox supply a local button context, and rows are pressable
// directly. Pass the same behaviour to those parts explicitly.
export function useOverlayPressStart(onPressStart?: (event: PressEvent) => void) {
  const container = useContext(ContainerContext);
  if (!container) return onPressStart;
  return (event: PressEvent) => {
    continuePointerDown(event, container);
    onPressStart?.(event);
  };
}
