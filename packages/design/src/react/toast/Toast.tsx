'use client';

import type { ComponentPropsWithRef } from 'react';
import {
  UNSTABLE_ToastQueue as AriaQueue, UNSTABLE_ToastRegion as Region, UNSTABLE_Toast as Notice,
  UNSTABLE_ToastContent as Content, Text, type ToastOptions,
} from 'react-aria-components';
import { Button } from '../button/Button';
import { Icon } from '../icon/Icon';
import { useKitScope } from '../provider/DesignProvider';
import { rx, type Status } from '../shared';

export interface ToastMessage {
  title: string;
  description?: string;
  status?: Status;
  action?: { label: string; onPress: () => void };
}

/** Create one queue per notification region. Actionable notices stay available until dismissed. */
export class ToastQueue extends AriaQueue<ToastMessage> {
  private nodes = new Map<string, HTMLElement>();

  constructor(maxVisibleToasts = 3) {
    super({ maxVisibleToasts });
  }

  override add(message: ToastMessage, options?: ToastOptions) {
    return super.add(message, message.action ? { ...options, timeout: undefined } : options);
  }

  /** @internal */
  register(key: string, node: HTMLElement | null) {
    if (node) this.nodes.set(key, node);
    else this.nodes.delete(key);
  }

  override close(key: string) {
    const node = this.nodes.get(key);
    if (!node) return super.close(key);
    if (node.hasAttribute('data-exiting')) return;
    node.setAttribute('data-exiting', '');
    const exit = node.getAnimations?.().find(a => a instanceof CSSAnimation && a.animationName === 'able-toast-out');
    if (!exit) return super.close(key);
    const finish = () => super.close(key);
    void exit.finished.then(finish, finish);
  }
}

export interface ToastProps extends Omit<ComponentPropsWithRef<typeof Region<ToastMessage>>, 'children' | 'queue'> {
  queue: ToastQueue;
}

/**
 * Mount once inside the themed app. Each queued message is announced without
 * taking focus. F6 reaches notifications, Tab reaches the action and close button.
 */
export function Toast({ queue, className, ...rest }: ToastProps) {
  return (
    <Region {...useKitScope()} {...rest} queue={queue} className={rx('able-ToastRegion', className)}>
      {({ toast }) => {
        const { title, description, status, action } = toast.content;
        return (
          <Notice toast={toast} className="able-Toast" ref={node => queue.register(toast.key, node)}>
            {status && <Icon name={status} className="able-Toast-icon" data-status={status} />}
            <Content className="able-Toast-content">
              <Text slot="title">{title}</Text>
              {description && <Text slot="description" className="able-Toast-description">{description}</Text>}
            </Content>
            {action && (
              <Button size="small" variant="ghost" tone="accent" onPress={event => {
                if (event.target.closest('.able-Toast[data-exiting]')) return;
                queue.close(toast.key);
                action.onPress();
              }}>{action.label}</Button>
            )}
            <Button slot="close" size="small" iconOnly variant="ghost"><Icon name="close" /></Button>
          </Notice>
        );
      }}
    </Region>
  );
}
