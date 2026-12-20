'use client';

import type { ComponentPropsWithRef } from 'react';
import { Button, cx, useMessages, type Strings } from '../../react';
import { useAgent } from '../core/AgentProvider';
import type { AgentContextItem } from '../core/types';

export type SuggestedPrompt = string | { label: string; text?: string; id?: string };
export interface SuggestedPromptsProps extends ComponentPropsWithRef<'div'> {
  prompts: readonly SuggestedPrompt[];
  context?: AgentContextItem[];
  strings?: Strings<'agentComposer'>;
  isDisabled?: boolean;
  onSend?(): void;
}

/** Whole questions that send immediately with the visible context. */
export function SuggestedPrompts({ prompts, context, isDisabled, className, strings, onSend, ...rest }: SuggestedPromptsProps) {
  const { send } = useAgent();
  const m = useMessages('agentComposer', strings);
  return <div role="group" aria-label={m.prompts} {...rest} className={cx('able-SuggestedPrompts', className)}>
    {prompts.map(item => {
      const { id, text, label } = typeof item === 'string' ? { label: item } : item;
      return <Button key={id ?? label} variant="soft" tone="neutral" isDisabled={isDisabled}
        onPress={() => {
          void send(text ?? label, context);
          onSend?.();
        }}>{label}</Button>;
    })}
  </div>;
}
