'use client';

import { useEffect, useRef, useState } from 'react';
import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Button, Icon, Inline, Stack, Surface, Text } from '../../react';
import { AgentProvider, useAgent } from './AgentProvider';
import { createScriptedAgent } from './script';
import type { AgentTool, AskUserInput } from './types';

export default { title: 'Agent/Core', component: AgentProvider };

const question: AskUserInput = {
  kind: 'choice', question: 'Is the last letter J or U?', target: 'order/postcode',
  options: ['J', 'U'].map(id => ({ id, label: 'BS1 4D' + id, preview: { tool: 'postcode', input: 'BS1 4D' + id } })),
};
const preview: AgentTool = {
  name: 'postcode', title: 'Check postcode', description: 'Show the postcode on the label.',
  effect: 'preview', risk: 'view', input: { type: 'string' },
  preview: value => [{ id: 'label', target: 'order/label', label: 'Postcode',
    before: { value: null }, after: { value: String(value) } }],
};
function Postcode({ frame }: { frame: number }) {
  const { calls, answer, send, store, targetAttributes, selectOption } = useAgent();
  const call = calls[0];
  const label = store.target('order/label')?.change?.after.value;
  const point = (id: string, active: boolean) => {
    if (call && (active || store.call(call.id)?.optionId === id)) selectOption(call.id, active ? id : undefined);
  };
  const outcome = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (frame === 1 && store.getSnapshot().messages.length) store.newConversation();
    if (frame >= 2 && !store.getSnapshot().messages.length) void send('Check the delivery postcode.');
    if (frame >= 3 && call?.status === 'awaiting') answer(call.id, 'J');
  }, [answer, send, frame, call, store]);
  return <Surface style={{ inlineSize: '100%', maxInlineSize: '24rem' }}>
    <Stack gap="md">
      <Text role="headline">Delivery address</Text>
      <span {...targetAttributes('order/postcode')}>14 Wharf Street, Bristol</span>
      <Inline align="center"><Icon name="question" /><Text>{question.question}</Text></Inline>
      <Inline>
        {question.options!.map(o => <Button key={o.id} isDisabled={call?.status !== 'awaiting'}
          onFocusChange={active => point(o.id, active)} onHoverChange={active => point(o.id, active)}
          onPress={() => {
            if (call && answer(call.id, o.id)) requestAnimationFrame(() => outcome.current?.focus());
          }}>{o.label}</Button>)}
      </Inline>
      <Text ref={outcome} tabIndex={-1} role="callout"
        style={{ display: 'flex', alignItems: 'center', minBlockSize: 'var(--able-hit-target)' }}>
        {typeof call?.output === 'string' ? 'You chose BS1 4D' + call.output : label ? 'Preview ' + label : 'Check the scanned address.'}
      </Text>
    </Stack>
  </Surface>;
}

function Example({ frame }: { frame: number }) {
  const [adapter] = useState(() => createScriptedAgent([
    { type: 'call.start', id: 'postcode', tool: 'ask_user', executes: 'app' },
    { type: 'call.ready', id: 'postcode', input: question },
    { type: 'turn.end', reason: 'tool_use' },
  ]));
  return <AgentProvider adapter={adapter} tools={[preview]}><Postcode frame={frame} /></AgentProvider>;
}

/** A host can present a question using its own controls beside the record. */
export const Answer: StoryObj<{ frame: number }> = {
  args: { frame: 2 },
  parameters: { layoutShift: { agentStates: [1, 2, 3] } },
  render: args => <Example {...args} />,
  play: async ({ canvasElement, globals, args }) => {
    if (globals.kits === 'all' || args.frame !== 2) return;
    const canvas = within(canvasElement);
    const button = canvas.getByRole('button', { name: 'BS1 4DJ' });
    await waitFor(() => expect(button).toBeEnabled());
    button.focus();
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'BS1 4DU' })).toHaveFocus();
    await expect(await canvas.findByText('Preview BS1 4DU')).toBeVisible();
    await userEvent.keyboard('{Enter}');
    const result = await canvas.findByText('You chose BS1 4DU');
    await waitFor(() => expect(result).toHaveFocus());
  },
};
