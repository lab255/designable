'use client';

import type { StoryObj } from '@storybook/react-vite';
import { I18nProvider } from 'react-aria-components';
import { expect, userEvent, within } from 'storybook/test';
import { Inline, Stack } from '../../react';
import { AgentDiff } from './AgentDiff';

export default { title: 'Agent/AgentDiff', component: AgentDiff };
const values = { before: { value: 72, unit: '°C' }, after: { value: 64.5, unit: '°C' } };
export const Default: StoryObj = {
  render: () => <Stack gap="lg" style={{ font: 'var(--able-text-body)', color: 'var(--able-color-label)', letterSpacing: 'var(--able-text-body-tracking)', inlineSize: '32rem' }}>
    <Inline gap="lg">
      <AgentDiff {...values} delta limits={{ low: 50, high: 80, unit: '°C' }} />
      <I18nProvider locale="de-DE">
        <AgentDiff {...values} delta strings={{ current: 'Aktuell', suggestedValue: 'Vorgeschlagen', lower: v => v + ' niedriger' }} />
      </I18nProvider>
    </Inline>
    <AgentDiff before={{ value: '12 Nov' }} after={{ value: '14 Nov' }} applied />
    <AgentDiff before={{ value: 'Ship by rail' }} after={{ value: 'Ship by road' }} />
    <AgentDiff before={{ value: 'Delivery entrance, Loading bay 3, West Building, Anchor Road, Bristol BS1 4D' }}
      after={{ value: 'Delivery entrance, Loading bay 7, East Building, Anchor Road, Bristol BS1 4DJ' }} />
    <AgentDiff dir="rtl" before={{ value: 'حاوية صغيرة' }} after={{ value: 'حاوية كبيرة' }} />
  </Stack>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const button = within(canvasElement).getByRole('button', { name: 'Show full change' });
    button.focus();
    await userEvent.keyboard('{Enter}');
    await expect(button).toHaveFocus();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await userEvent.keyboard('{Enter}');
  },
};
