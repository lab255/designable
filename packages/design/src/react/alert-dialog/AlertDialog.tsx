'use client';

import { DialogPanel, type DialogProps } from '../dialog/Dialog';
import { cx } from '../shared';

export interface AlertDialogProps extends Omit<DialogProps, 'isDismissable'> {
  actions: NonNullable<DialogProps['actions']>;
  description: string;
}

/** Interrupts for a decision. Outside clicks are ignored and focus starts on Cancel or Close, never Delete. */
export function AlertDialog({ className, ...rest }: AlertDialogProps) {
  return <DialogPanel {...rest} alert className={cx('able-AlertDialog', className)} />;
}
