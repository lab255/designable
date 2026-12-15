'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within, waitFor } from 'storybook/test';
import { useState } from 'react';
import { Tag, TagGroup } from '../overlays';

export default { title: 'Components/Tag', component: Tag } satisfies Meta<typeof Tag>;
type Story = StoryObj<typeof Tag>;

function Recipients() {
  const [names, setNames] = useState(['June', 'Kai', 'Alex']);
  return (
    <TagGroup aria-label="Recipients" onRemove={keys => setNames(names.filter(name => !keys.has(name)))}>
      {names.map(name => <Tag key={name} id={name}>{name}</Tag>)}
    </TagGroup>
  );
}

export const Default: Story = {
  render: () => (
    <TagGroup aria-label="Filter by team" selectionMode="multiple" defaultSelectedKeys={['design']}>
      <Tag id="design">Design</Tag>
      <Tag id="ops">Operations</Tag>
      <Tag id="legal" isDisabled>Legal</Tag>
    </TagGroup>
  ),
};

export const Removable: Story = { render: () => <Recipients /> };

export const Keyboard: Story = {
  ...Removable,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    await canvas.findAllByRole('row');
    await userEvent.tab();
    const row = canvas.getByRole('row', { name: /June/ });
    await expect(row).toHaveFocus();
    await userEvent.keyboard('{Backspace}');
    await waitFor(() => expect(row).not.toBeInTheDocument());
    await waitFor(() => expect(canvas.getByRole('row', { name: /Kai/ })).toHaveFocus());
  },
};
