'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { useState } from 'react';
import { Button } from '../button/Button';
import { Icon } from '../icon/Icon';
import { Stack } from '../layout/Layout';
import { Text } from '../text/Text';
import { EmptyState } from '../overlays';

export default { title: 'Components/EmptyState', component: EmptyState } satisfies Meta<typeof EmptyState>;
type Story = StoryObj<typeof EmptyState>;

function Results() {
  const [filtered, setFiltered] = useState(true);
  return filtered ? (
    <EmptyState title="No matching projects" icon={<Icon name="search" />}
      action={<Button onPress={() => setFiltered(false)}>Clear filters</Button>}>
      Try a different name or clear the location filter.
    </EmptyState>
  ) : <Stack><Text>North Pier</Text><Button autoFocus onPress={() => setFiltered(true)}>Filter projects</Button></Stack>;
}

function SavedProjects() {
  const [browse, setBrowse] = useState(false);
  return browse ? (
    <Stack><Text>North Pier</Text><Button autoFocus onPress={() => setBrowse(false)}>Back to saved</Button></Stack>
  ) : (
    <EmptyState title="No saved projects" icon={<Icon name="bookmark" />}
      action={<Button variant="solid" onPress={() => setBrowse(true)}>Browse projects</Button>}>
      Bookmark a project to find it here.
    </EmptyState>
  );
}

export const Default: Story = { render: () => <SavedProjects /> };
export const NoMatches: Story = { render: () => <Results /> };

export const Keyboard: Story = {
  ...NoMatches,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('heading', { name: 'No matching projects' })).toBeVisible();
    await userEvent.tab();
    const button = canvas.getByRole('button', { name: 'Clear filters' });
    await expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(canvas.getByRole('button', { name: 'Filter projects' })).toHaveFocus();
  },
};
