'use client';

import { useCallback, type ComponentPropsWithRef } from 'react';
import {
  composeRenderProps, DialogTrigger, Popover as AriaPopover, PopoverContext,
  useSlottedContext, type DialogTriggerProps,
} from 'react-aria-components';
import { quietReturn } from '../quietReturn';
import { useMergedRef } from '../useMergedRef';
import { rx } from '../shared';
import { useKitScope } from '../provider/DesignProvider';
import { hostDialog, OverlayTriggerButton, useOverlayContainer } from '../provider/OverlayContainer';

export function PopoverTrigger({ children, ...props }: DialogTriggerProps) {
  return <DialogTrigger {...props}><OverlayTriggerButton>{children}</OverlayTriggerButton></DialogTrigger>;
}

export type PopoverProps = ComponentPropsWithRef<typeof AriaPopover>;

// Some traps focus the host itself, others its first available control.
function firstTabStop(dialog: Element) {
  const controls = dialog.querySelectorAll<HTMLElement>(
    'a[href], button, input, select, textarea, summary, [tabindex], [contenteditable]',
  );
  for (const control of controls) {
    if (control.tabIndex < 0 || control.matches(':disabled, input[type="hidden"]') || control.closest('[hidden], [inert]')) continue;
    if (control.checkVisibility?.({ visibilityProperty: true }) !== false) return control;
  }
}

/**
 * Anchors a floating surface to a trigger. Pair with PopoverTrigger and a
 * Button, or nest inside MenuTrigger, Select or ComboBox. Content owns its
 * padding. Escape dismisses the surface and restores focus to the trigger.
 */
export function Popover({ className, style, ref, ...rest }: PopoverProps) {
  const container = useOverlayContainer();
  // React Aria already puts a submenu with the menu it belongs to.
  const context = useSlottedContext(PopoverContext);
  const submenu = context?.trigger === 'SubmenuTrigger';
  const portal = rest.UNSTABLE_portalContainer ?? container.UNSTABLE_portalContainer;
  const trigger = rest.triggerRef ?? context?.triggerRef;
  // A foreign focus trap can focus its dialog as soon as the popup disappears.
  // React Aria restores on the next frame only if focus is still on the body.
  const restore = useCallback((node: HTMLDivElement | null) => {
    if (!node || !portal || submenu || rest.restoreFocus) return;
    const dialog = hostDialog(portal);
    if (!dialog) return;
    return () => {
      const target = trigger?.current;
      const before = dialog.ownerDocument.activeElement;
      queueMicrotask(() => {
        if (node.isConnected || !(target instanceof HTMLElement) || !dialog.contains(target)) return;
        const active = dialog.ownerDocument.activeElement;
        // Leave a control alone if it already had focus before removal.
        if (active === dialog || (active !== before && active !== target && dialog.contains(active) && active === firstTabStop(dialog))) {
          target.focus({ preventScroll: true });
        }
      });
    };
  }, [portal, submenu, rest.restoreFocus, trigger]);
  const merged = useMergedRef(restore, ref);
  // The arrow that closes a submenu moves the focus, so the ring stays. A triggerRef
  // of one's own can be an anchor without focus, such as both parts of a SplitButton.
  const opener = context?.triggerRef ?? rest.triggerRef;
  const quiet = useCallback(
    (node: HTMLDivElement | null) => submenu ? undefined : quietReturn(node, opener?.current),
    [submenu, opener],
  );
  return <AriaPopover {...useKitScope()} {...(submenu ? {} : container)} {...rest} ref={useMergedRef(quiet, portal ? merged : ref)} className={rx('able-Popover', className)}
    // React Aria puts a z-index of its own inline, where a stylesheet cannot reach it.
    style={composeRenderProps(style, own => ({ zIndex: 'var(--able-layer-overlay)', ...own }))} />;
}
