'use client';

import { useCallback, type ComponentPropsWithRef, type ReactNode } from 'react';
import { Dialog as AriaDialog, Heading, Modal, ModalOverlay, PopoverContext, Text, useSlottedContext, type ModalOverlayProps } from 'react-aria-components';
import { Button } from '../button/Button';
import { Icon } from '../icon/Icon';
import { useKitScope } from '../provider/DesignProvider';
import { cx } from '../shared';

export { DialogTrigger } from 'react-aria-components';

export interface DialogAction {
  label: string;
  role: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
  isDisabled?: boolean;
}

export interface DialogProps extends Omit<ComponentPropsWithRef<typeof AriaDialog>, 'title' | 'role'>,
  Pick<ModalOverlayProps, 'isOpen' | 'defaultOpen' | 'onOpenChange' | 'isDismissable' | 'restoreFocus'> {
  title: ReactNode;
  /** A short summary announced with the title. */
  description?: ReactNode;
  /** Actions close the dialog. For a form that may need validation, render your own buttons as children. */
  actions?: readonly DialogAction[];
  closeLabel?: string;
}

interface PanelProps extends DialogProps {
  edge?: 'start' | 'end' | 'bottom';
  alert?: boolean;
}

export function DialogPanel({
  isOpen, defaultOpen, onOpenChange, isDismissable = true, restoreFocus, title, description, children,
  actions = [], className, closeLabel = 'Close', edge, alert, ...rest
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

  // A risky decision always starts on a safe way out, even when the caller lists Delete first.
  const risky = alert || actions.some(action => action.role === 'destructive');
  const initial = actions.find(action => !action.isDisabled && action.role === (risky ? 'cancel' : 'default'));
  const showClose = !actions.length || (risky && !initial);
  return (
    <ModalOverlay {...useKitScope()} dir={rest.dir} className="able-ModalOverlay" data-edge={edge}
      isOpen={isOpen} defaultOpen={defaultOpen} onOpenChange={onOpenChange}
      isDismissable={!alert && isDismissable} restoreFocus={restoreFocus}>
      <Modal ref={measureOrigin} className="able-Modal" data-edge={edge}>
        <AriaDialog {...rest} role={alert ? 'alertdialog' : 'dialog'} className={cx('able-Dialog', className)}>
          {state => (
            <>
              <div className="able-Dialog-heading">
                <Heading slot="title" className="able-Dialog-title">{title}</Heading>
                {showClose && (
                  <Button variant="ghost" iconOnly slot="close" autoFocus aria-label={closeLabel}>
                    <Icon name="close" />
                  </Button>
                )}
              </div>
              {description != null && <Text slot="description" className="able-Dialog-description">{description}</Text>}
              {typeof children === 'function' ? children(state) : children}
              {actions.length > 0 && (
                <div className="able-Dialog-actions">
                  {actions.map(action => (
                    <Button key={action.label} data-action={action.role} autoFocus={initial === action}
                      variant={action.role === 'default' ? 'solid' : 'outline'}
                      tone={action.role === 'destructive' ? 'danger' : action.role === 'default' ? 'accent' : 'neutral'}
                      isDisabled={action.isDisabled} onPress={() => { action.onPress?.(); state.close(); }}>
                      {action.label}
                    </Button>
                  ))}
                </div>
              )}
            </>
          )}
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}

/** A named, focus-contained task. Pair with DialogTrigger or control isOpen. Escape closes and returns focus. */
export function Dialog(props: DialogProps) {
  return <DialogPanel {...props} />;
}
