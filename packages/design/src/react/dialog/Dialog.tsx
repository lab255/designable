'use client';

import {
  useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState,
  type ComponentPropsWithRef, type ReactNode,
} from 'react';
import {
  Dialog as AriaDialog, Group, Heading, Modal, ModalOverlay, OverlayTriggerStateContext,
  PopoverContext, Text, useSlottedContext, type DialogRenderProps, type ModalOverlayProps,
} from 'react-aria-components';
import { Button } from '../button/Button';
import { Icon } from '../icon/Icon';
import type { Strings } from '../messages/catalogue';
import { useMessages } from '../messages/Messages';
import { useKitScope } from '../provider/DesignProvider';
import { useOverlayContainer } from '../provider/OverlayContainer';
import { quietReturn } from '../quietReturn';
import { cx } from '../shared';

export { DialogTrigger } from 'react-aria-components';

export interface DialogAction {
  label: string;
  role: 'default' | 'cancel' | 'destructive';
  /** Wait for a promise. Returning or resolving to false, throwing or rejecting keeps the dialog open. All other results close it. */
  onPress?: () => unknown;
  /** A short, actionable message on failure. Thrown errors are never shown directly. */
  errorMessage?: string;
  isDisabled?: boolean;
}

export interface DialogProps extends Omit<ComponentPropsWithRef<typeof AriaDialog>, 'title' | 'role'>,
  Pick<ModalOverlayProps, 'isOpen' | 'defaultOpen' | 'onOpenChange' | 'isDismissable' | 'restoreFocus'> {
  title: ReactNode;
  /** A short summary announced with the title. */
  description?: ReactNode;
  /** Medium is 28rem. Fit follows the content up to the available width. */
  size?: 'small' | 'medium' | 'large' | 'fit';
  strings?: Strings<'dialog'>;
  /** Actions close on success. A failed action announces its error above the buttons. */
  actions?: readonly DialogAction[];
  closeLabel?: string;
}

interface PanelProps extends DialogProps {
  edge?: 'start' | 'end' | 'bottom';
  alert?: boolean;
}

export function DialogPanel({
  isOpen, defaultOpen, onOpenChange, isDismissable = true, restoreFocus, title, description, children,
  actions, className, closeLabel, edge, alert, size, strings, ...rest
}: PanelProps) {
  const anchor = useSlottedContext(PopoverContext)?.triggerRef;
  const measureOrigin = useCallback((node: HTMLDivElement | null) => {
    if (!node || edge) return;
    const trigger = anchor?.current;
    if (!trigger) return;
    // Measure the untransformed panel inside the fixed overlay, once at mount.
    const rect = trigger.getBoundingClientRect();
    const x = rect.left + rect.width / 2 - node.offsetLeft;
    const y = rect.top + rect.height / 2 - node.offsetTop;
    node.style.transformOrigin = x + 'px ' + y + 'px';
  }, [anchor, edge]);

  return (
    <ModalOverlay ref={quietReturn} {...useKitScope()} {...useOverlayContainer()} dir={rest.dir} className="able-ModalOverlay" data-edge={edge}
      isOpen={isOpen} defaultOpen={defaultOpen} onOpenChange={onOpenChange}
      isDismissable={!alert && isDismissable} restoreFocus={restoreFocus}>
      <Modal ref={measureOrigin} className="able-Modal" data-edge={edge} data-dialog-size={size ?? (edge ? undefined : 'medium')}>
        <AriaDialog {...rest} role={alert ? 'alertdialog' : 'dialog'} className={cx('able-Dialog', className)}>
          {state => (
            <DialogContent title={title} description={description} alert={alert} actions={actions}
              closeLabel={closeLabel} strings={strings} close={state.close}>
              {typeof children === 'function' ? children(state) : children}
            </DialogContent>
          )}
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}

const fields = [
  'input:not([type="hidden"], [type="button"], [type="submit"], [type="reset"], [type="image"])',
  'textarea', 'select', '[contenteditable="true"]', '[role="textbox"]', '[role="combobox"]',
  '[role="spinbutton"]', '[role="switch"]', '[role="checkbox"]', '[role="radio"]', 'button[aria-haspopup="listbox"]',
].join(',');

type ContentProps = Pick<PanelProps, 'title' | 'description' | 'alert' | 'actions' | 'closeLabel' | 'strings'> &
  DialogRenderProps & { children: ReactNode };

// Keep the state inside the portal so every opening starts a new task, including for DialogTrigger.
function DialogContent({ title, description, alert, actions = [], closeLabel, strings, children, close }: ContentProps) {
  const m = useMessages('dialog', strings);
  const titleId = useId();
  const body = useRef<HTMLDivElement>(null);
  const fallback = useRef<HTMLButtonElement>(null);
  const open = useContext(OverlayTriggerStateContext)?.isOpen;
  const [scrollable, setScrollable] = useState(false);
  const [pending, setPending] = useState<string>();
  const [error, setError] = useState<{ id: number; message: string }>();
  const run = useRef(0);

  const risky = alert || actions.some(action => action.role === 'destructive');
  const cancel = actions.find(action => !action.isDisabled && action.role === 'cancel');
  const initial = risky ? cancel : actions.find(action => !action.isDisabled && action.role === 'default') ?? cancel;
  const messages = actions.filter(action => action.onPress).map(action => action.errorMessage || m.failed);

  useEffect(() => {
    const pane = body.current;
    if (!open || !pane) return;
    // Child autoFocus effects have run. An alert always takes the safe way out.
    if (!alert) {
      if (pane.contains(pane.ownerDocument.activeElement)) {
        // React Aria focuses without scrolling. Reveal a requested field below the fold.
        const field = pane.ownerDocument.activeElement!;
        const bounds = pane.getBoundingClientRect();
        const rect = field.getBoundingClientRect();
        if (rect.top < bounds.top || rect.bottom > bounds.bottom)
          pane.scrollTop += rect.top - bounds.top - (bounds.height - rect.height) / 2;
        return;
      }
      for (const field of pane.querySelectorAll<HTMLElement>(fields)) {
        if (field.tabIndex < 0 || field.matches(':disabled, [aria-disabled="true"]') ||
          field.closest('[inert], [aria-hidden="true"]') || !field.getClientRects().length) continue;
        field.focus();
        if (field !== pane.ownerDocument.activeElement) continue;
        // Match Tab into a prefilled name. Leave paragraphs and non-text controls alone.
        if (field instanceof HTMLInputElement && !field.readOnly && field.value &&
          ['text', 'search', 'url', 'tel', 'email', 'password'].includes(field.type)) field.select();
        return;
      }
    }
    fallback.current?.focus({ preventScroll: true });
  }, [alert, open]);

  useLayoutEffect(() => {
    const pane = body.current!;
    function measure() {
      const remaining = pane.scrollHeight - pane.clientHeight;
      setScrollable(remaining > 0);
      pane.toggleAttribute('data-above', pane.scrollTop > 0);
      pane.toggleAttribute('data-below', pane.scrollTop < remaining - 0.5);
    }
    const observer = new ResizeObserver(() => {
      // Keep the field's trailing edge lined up with the actions on classic scrollbar systems.
      pane.style.setProperty('--able-_gutter', (pane.offsetWidth - pane.clientWidth) + 'px');
      measure();
    });
    observer.observe(pane);
    observer.observe(pane.firstElementChild!);
    pane.addEventListener('scroll', measure);
    measure();
    return () => {
      pane.removeEventListener('scroll', measure);
      observer.disconnect();
    };
  }, []);

  // A dismissed request must never close a later opening, even during an exit animation.
  useLayoutEffect(() => {
    if (open) {
      setPending(undefined);
      setError(undefined);
    }
    return () => { run.current++; };
  }, [open]);

  async function press(action: DialogAction) {
    if (pending != null) return;
    const id = ++run.current;
    setError(undefined);
    let result: unknown;
    try {
      result = action.onPress?.();
      if (typeof (result as PromiseLike<unknown> | null)?.then === 'function') {
        setPending(action.label);
        result = await result;
      }
    } catch {
      result = false;
    }
    if (run.current !== id) return;
    setPending(undefined);
    if (result === false) setError({ id, message: action.errorMessage || m.failed });
    else close();
  }

  return (
    <>
      <div className="able-Dialog-heading">
        <Heading slot="title" className="able-Dialog-title"><span id={titleId}>{title}</span></Heading>
        {!initial && (
          <Button variant="ghost" iconOnly slot="close" ref={fallback} aria-label={closeLabel ?? m.close}>
            <Icon name="close" />
          </Button>
        )}
      </div>
      <Group className="able-Dialog-body" ref={body} role={scrollable ? 'region' : 'presentation'}
        aria-labelledby={scrollable ? titleId : undefined} tabIndex={scrollable ? 0 : undefined}
        onFocus={e => e.currentTarget.toggleAttribute('data-self', e.target === e.currentTarget)}>
        <div className="able-Dialog-content">
          {description != null && <Text slot="description" className="able-Dialog-description">{description}</Text>}
          {children}
        </div>
      </Group>
      {actions.length > 0 && (
        <div className="able-Dialog-footer">
          {messages.length > 0 && (
            <div className="able-Dialog-message" data-error={!!error || undefined}>
              <Icon name="danger" />
              {messages.map((message, i) => <span key={i} aria-hidden="true">{message}</span>)}
              {error && <span key={error.id} role="alert">{error.message}</span>}
            </div>
          )}
          <div className="able-Dialog-actions">
            {actions.map(action => (
              <Button key={action.label} data-action={action.role} ref={initial === action ? fallback : undefined}
                variant={action.role === 'default' ? 'solid' : 'outline'}
                tone={action.role === 'destructive' ? 'danger' : action.role === 'default' ? 'accent' : 'neutral'}
                isPending={pending === action.label || undefined}
                pendingLabel={pending === action.label ? m.pending : undefined}
                stateIndicator={pending === action.label ? 'icon' : undefined}
                isDisabled={action.isDisabled || (pending != null && pending !== action.label)}
                onPress={() => press(action)}>
                {action.label}
              </Button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

/**
 * A named, focus-contained task. Pair with DialogTrigger or control isOpen.
 * Focus starts at an autoFocus child, the first available field or a safe action.
 * When the dialog picks an editable, prefilled single-line text input, it selects the value.
 * Set autoFocus on the field to manage the selection yourself.
 * The body scrolls between the title and the actions. Escape returns focus,
 * with a focus ring only if the trigger had one when the dialog opened.
 */
export function Dialog(props: DialogProps) {
  return <DialogPanel {...props} />;
}
