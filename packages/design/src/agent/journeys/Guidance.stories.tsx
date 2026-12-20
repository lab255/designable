'use client';

import { useEffect, useState } from 'react';
import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Button, Icon, Inline, Stack, Surface, Text } from '../../react';
import { AgentProvider, AgentTarget, SuggestedPrompts, createScriptedAgent, useAgent, useAgentActions } from '../index';

export default { title: 'Agent/Journeys/Guidance' };

const pricing = 'Which plan fits a team of 12?';
const door = 'Which door is mine?';

function Plans() {
  const { messages, changes, show, undo, offline } = useAgent();
  const [billing, setBilling] = useState('Monthly');
  useAgentActions('pricing', {
    read: () => ({ value: billing }),
    check: () => undefined,
    apply: async c => setBilling(String(c.after.value)),
    undo: async c => setBilling(String(c.before.value)),
  });
  const applied = changes.get('billing')?.status === 'applied';
  const yearly = billing === 'Yearly';
  return <Stack gap="xl" style={{ inlineSize: '48rem', maxInlineSize: '100%' }}>
    <Text as="h1" role="display3">Plans for your team</Text>
    <Text role="headline">{billing} billing</Text>
    <div style={{ display: 'grid', gap: 'var(--able-space-lg)', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 15rem), 1fr))' }}>
      <Surface><Stack>
        <Text as="h2" role="title2">Studio</Text>
        <Text role="title1" numeric>{yearly ? '€120' : '€12'}</Text>
        <Text>Up to five people</Text>
      </Stack></Surface>
      <AgentTarget id="pricing/team" label="Team" marker="none" tabIndex={-1}
        style={{ padding: 'var(--able-space-lg)', border: 'var(--able-stroke-regular) solid var(--able-color-outline-border)' }}>
        <Stack>
          <Text as="h2" role="title2">Team</Text>
          <Text role="title1" numeric>{yearly ? '€360' : '€36'}</Text>
          <Text>Up to twenty people</Text>
        </Stack>
      </AgentTarget>
    </div>
    <Surface as="aside" aria-label="Assistant">
      <Stack>
        <SuggestedPrompts prompts={[pricing]} isDisabled={!!messages.length} />
        <span role="status">{messages[1]?.text}</span>
        {applied && <Inline>
          <Button onPress={() => void show('pricing/team')}>Show Team</Button>
          <Button onPress={() => void undo('billing')} isDisabled={offline}>Undo</Button>
        </Inline>}
      </Stack>
    </Surface>
  </Stack>;
}

function Concierge() {
  const [adapter] = useState(() => createScriptedAgent([
    { type: 'text', delta: 'Team covers 12 people. Yearly billing saves €72 over twelve monthly payments.' },
    { type: 'act', change: { id: 'billing', target: 'pricing/team', action: 'billing', label: 'Team billing',
      before: { value: 'Monthly' }, after: { value: 'Yearly' } } },
  ]));
  return <AgentProvider adapter={adapter} now={adapter.now} actions={{ billing: 'view' }}><Plans /></AgentProvider>;
}

export const PricingConcierge: StoryObj = {
  render: () => <Concierge />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: pricing })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    if (globals.purpose === 'machine') {
      await expect(canvas.getByText('Monthly billing')).toBeVisible();
      return;
    }
    const show = await canvas.findByRole('button', { name: 'Show Team' });
    await expect(canvas.getByText('Yearly billing')).toBeVisible();
    show.focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(canvasElement.querySelector('[data-agent-target="pricing/team"]')).toHaveFocus());
    await expect(canvas.getByRole('button', { name: 'Undo' })).toBeEnabled();
  },
};

function MapHelp() {
  const { messages, locate } = useAgent();
  const answer = messages[1]?.text;
  useEffect(() => { if (answer) locate('locker/B12'); }, [answer, locate]);
  return <Stack gap="lg" style={{ inlineSize: '24rem', maxInlineSize: '100%' }}>
    <Text as="h1" role="title1">Need a hand?</Text>
    <SuggestedPrompts prompts={[door]} />
    <span role="status">{answer}</span>
    <div role="group" aria-label="Bank B door map" style={{ display: 'grid', gap: 'var(--able-space-sm)', gridTemplateColumns: 'repeat(3,minmax(0,1fr))' }}>
      {Array.from({ length: 15 }, (_, i) => {
        const label = 'B' + (i + 1);
        const yours = !!answer && i === 11;
        return <AgentTarget key={label} id={'locker/' + label} marker="none" label={label}>
          <Surface padding="xs">
            <Inline justify="between">
              <Text as="span" role="headline">{label}</Text>
              {yours && <Icon name="package" label="Yours" />}
            </Inline>
          </Surface>
        </AgentTarget>;
      })}
    </div>
  </Stack>;
}

function Kiosk() {
  const [adapter] = useState(() => createScriptedAgent([{ type: 'text', delta: 'B12 is yours. Look for the parcel symbol on the right, four doors down.' }]));
  return <AgentProvider adapter={adapter} now={adapter.now}><MapHelp /></AgentProvider>;
}

export const KioskHelp: StoryObj = {
  render: () => <Kiosk />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    await userEvent.tab();
    const ask = canvas.getByRole('button', { name: door });
    await expect(ask).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(await canvas.findByText(/B12 is yours/)).toBeVisible();
    await waitFor(() => expect(canvasElement.querySelector('[data-agent-located]')).toHaveTextContent('B12'));
    await expect(canvas.getAllByRole('button')).toHaveLength(1);
    await expect(ask).toHaveFocus();
  },
};
