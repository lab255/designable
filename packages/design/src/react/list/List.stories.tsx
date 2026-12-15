'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { useState } from 'react';
import { Button } from '../button/Button';
import { Icon } from '../icon/Icon';
import { List, ListItem, Avatar, EmptyState } from '../overlays';

export default { title: 'Components/List', component: List } satisfies Meta<typeof List>;
type Story = StoryObj<typeof List>;

export const Default: Story = {
  render: () => (
    <List aria-label="Reviewers" selectionMode="multiple" defaultSelectedKeys={['kai']}>
      <ListItem id="kai" textValue="Kai Chen"><Avatar name="Kai Chen" decorative /> Kai Chen</ListItem>
      <ListItem id="june" textValue="June Park"><Avatar name="June Park" decorative /> June Park</ListItem>
      <ListItem id="alex" textValue="Alex Reid" isDisabled><Avatar name="Alex Reid" decorative /> Alex Reid</ListItem>
    </List>
  ),
};

export const Single: Story = {
  render: () => (
    <List aria-label="Delivery" selectionMode="single" selectionBehavior="replace" defaultSelectedKeys={['store']}>
      <ListItem id="store">Collect in store</ListItem>
      <ListItem>Home delivery</ListItem>
    </List>
  ),
};

function Reviewers() {
  const [added, setAdded] = useState(false);
  return (
    <List aria-label="Reviewers" renderEmptyState={() => (
      <EmptyState title="No reviewers" icon={<Icon name="users" />}
        action={<Button onPress={() => setAdded(true)}>Add me</Button>}>
        Add a reviewer to sign off on changes.
      </EmptyState>
    )}>
      {added && <ListItem>Kai Chen (you)</ListItem>}
    </List>
  );
}

export const Empty: Story = { render: () => <Reviewers /> };

export const Keyboard: Story = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    await canvas.findAllByRole('row');
    await userEvent.tab();
    await expect(canvas.getByRole('row', { name: /Kai Chen/ })).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    const june = canvas.getByRole('row', { name: /June Park/ });
    await expect(june).toHaveFocus();
    const avatar = june.querySelector('.able-Avatar')!;
    const before = avatar.getBoundingClientRect();
    await userEvent.keyboard(' ');
    await expect(june).toHaveAttribute('aria-selected', 'true');
    await expect(avatar.getBoundingClientRect().toJSON()).toEqual(before.toJSON());
  },
};
