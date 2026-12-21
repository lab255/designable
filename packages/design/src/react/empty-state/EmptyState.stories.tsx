'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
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

const clearFilters = fn();

/** One quiet line at the head of a pane. Longer messages wrap with their action. */
export const Small: Story = {
  render: () => (
    <Stack style={{ inlineSize: 'min(100%, 20rem)' }}>
      <EmptyState size="small" title="No recent searches" />
      <EmptyState size="small" title="No results." icon={<Icon name="search" />}
        action={<Button onPress={clearFilters}>Clear filters</Button>}>Try another name.</EmptyState>
    </Stack>
  ),
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole('heading')).toBeNull();
    const action = canvas.getByRole('button', { name: 'Clear filters' });
    await expect(action).toHaveAttribute('data-variant', 'link');
    await userEvent.tab();
    await expect(action).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(clearFilters).toHaveBeenCalled();
  },
};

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
