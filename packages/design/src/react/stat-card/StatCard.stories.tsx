'use client';
import { Button, Stack, Grid, StatCard } from '../index';
import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
export default { title: 'Components/StatCard', component: StatCard };
export const Default = {
  render: () => (
    <Stack>
      <Grid minColumnWidth="12rem">
        <StatCard label="Orders" value="148" delta={{ direction: 'up', label: '8% this month' }} />
        <StatCard label="Dispatch time" value="16" unit="min" delta={{ direction: 'down', label: '4 minutes' }} />
        <StatCard label="Returns" value="2" unit="%" delta={{ direction: 'steady', label: 'since April' }} />
      </Grid>
      <Button>View orders</Button>
    </Stack>
  ),
};

export const Keyboard: StoryObj = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    await userEvent.tab();
    await expect(within(canvasElement).getByRole('button', { name: 'View orders' })).toHaveFocus();
  },
};
