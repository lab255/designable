'use client';
import { useState } from 'react';
import { CommandPalette } from './CommandPalette';
import { commands } from '../patterns/Workspace';
import { expect, userEvent, within, waitFor } from 'storybook/test';
import type { StoryObj } from '@storybook/react-vite';
export default { title: 'Components/CommandPalette', component: CommandPalette };
function Search() {
  const [label, set] = useState('');
  return (
    <>
      <CommandPalette
        commands={commands}
        recent={['Inbox']}
        search={async (q) => commands.filter((c) => c.label.includes(q))}
        onSelect={(c) => set(c.label)}
      />
      <span role="status">{label}</span>
    </>
  );
}
export const Default = { render: () => <Search /> };
export const Keyboard: StoryObj = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    const box = await within(document.body).findByRole('searchbox');
    await waitFor(() => expect(box).toHaveFocus());
    await userEvent.keyboard('Zanzibar');
    await within(document.body).findByText(/No results/);
    await userEvent.keyboard('{Escape}{Escape}');
    await waitFor(() => expect(within(canvasElement).getByRole('button', { name: /Search/ })).toHaveFocus());
  },
};
