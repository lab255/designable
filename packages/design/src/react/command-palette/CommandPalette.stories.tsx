'use client';
import { useState } from 'react';
import { Button, TextField, Icon, Inline, Stack, Text, Divider } from '../index';
import { CommandPalette, type Command } from './CommandPalette';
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
    await userEvent.keyboard(
      /Mac|iPhone|iPad|iPod/.test(navigator.platform) ? '{Meta>}k{/Meta}' : '{Control>}k{/Control}',
    );
    await expect(within(document.body).queryByRole('dialog')).toBeNull();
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

const directory: Command[] = [
  {
    id: 'mara',
    label: 'Mara Chen',
    description: 'North Pier · Customer',
    avatar: { initials: 'MC' },
    group: 'People',
    tags: ['Priority'],
    preview: 'Four orders since 2024. Mara prefers collection after 15:00, when the reception desk reopens.',
  },
  {
    id: 'june',
    label: 'June Park',
    description: 'Operations lead',
    avatar: { initials: 'JP' },
    group: 'People',
    tags: ['Team'],
    preview: (
      <Stack gap="md">
        <Text tone="secondary" role="callout">
          Operations lead · North Pier
        </Text>
        <Divider />
        <span>June coordinates weekday pickups from bays 1 and 2. On shift today until 17:30.</span>
        <Text role="headline">Next collection</Text>
        <span>16:00 · Bay 2 · 14 parcels</span>
      </Stack>
    ),
  },
  {
    id: 'bay',
    label: 'Bay 2 pickup',
    description: 'Today at 16:00',
    group: 'Dispatches',
    leading: <Icon name="truck" />,
    tags: ['Ready'],
    preview: 'The courier is collecting 14 parcels. Have the manifest signed before the van leaves.',
  },
  {
    id: 'note',
    label: 'Dispatch note',
    description: 'Order #4218 · Mara Chen',
    group: 'Dispatches',
    leading: <Icon name="file" />,
    shortcut: '⌘ D',
    preview: 'Please ask reception for a signature and leave the parcel at the desk on level three.',
  },
  {
    id: 'east',
    label: 'East Depot',
    description: 'Dock 1 · Express',
    group: 'Locations',
    leading: <Icon name="warehouse" />,
    preview: 'Use the River Road entrance for collections before 09:00.',
  },
  {
    id: 'pier',
    label: 'North Pier',
    description: 'Bays 1 and 2',
    group: 'Locations',
    leading: <Icon name="warehouse" />,
    preview: 'Last collection is at 17:00 on weekdays. There is no weekend service.',
  },
];
function DirectorySearch() {
  const [chosen, setChosen] = useState<Command>();
  return (
    <Stack style={{ padding: 'var(--able-space-lg)' }}>
      <Inline justify="between">
        <Text role="title3">Harbour</Text>
        <CommandPalette shortcut commands={directory} showPreview onSelect={setChosen} />
      </Inline>
      <Divider />
      <div role="status">
        {chosen && (
          <Stack>
            <Text role="title3">{chosen.label}</Text>
            {chosen.preview}
          </Stack>
        )}
      </div>
    </Stack>
  );
}
export const Directory = { parameters: { layout: 'fullscreen' }, render: () => <DirectorySearch /> };
export const Preview: StoryObj = {
  ...Directory,
  play: async ({ globals }) => {
    if (globals.kits === 'all') return;
    const c = within(document.body);
    await userEvent.keyboard(
      /Mac|iPhone|iPad|iPod/.test(navigator.platform) ? '{Meta>}k{/Meta}' : '{Control>}k{/Control}',
    );
    const box = await c.findByRole('searchbox');
    await waitFor(() => expect(box).toHaveFocus());
    const dialog = c.getByRole('dialog');
    await waitFor(() => expect(dialog).toBeVisible());
    await document.fonts.ready;
    const height = dialog.offsetHeight;
    await userEvent.keyboard('priority');
    await c.findByText('1 result');
    await waitFor(() => expect(c.getByRole('menuitem', { name: /Mara Chen/ })).toBeVisible());
    await userEvent.clear(box);
    await c.findByText('6 results');
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    const preview = c.queryByRole('group', { name: 'Preview' });
    if (preview) await waitFor(() => expect(preview).toHaveTextContent('June coordinates'));
    await expect(dialog.offsetHeight).toBe(height);
  },
};

function ControlledSearch() {
  const [open, setOpen] = useState(false);
  const [chosen, select] = useState<Command>();
  return (
    <Stack gap="md" style={{ inlineSize: 'min(30rem, 100%)' }}>
      <TextField label="Dispatch notes" defaultValue="Meet the driver at the south entrance." />
      <Inline>
        <Button aria-haspopup="dialog" onPress={() => setOpen(true)}>
          Find a contact
        </Button>
        <span role="status">{chosen?.label}</span>
      </Inline>
      <CommandPalette
        isOpen={open}
        onOpenChange={setOpen}
        shortcut={{ key: 'j' }}
        commands={directory}
        onSelect={select}
      />
    </Stack>
  );
}
export const Controlled: StoryObj = {
  render: () => <ControlledSearch />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    const body = within(document.body);
    const mod = /Mac|iPhone|iPad|iPod/.test(navigator.platform) ? 'Meta' : 'Control';
    const chord = '{' + mod + '>}j{/' + mod + '}';
    await expect(c.queryByRole('button', { name: /Search/ })).toBeNull();
    await userEvent.tab();
    await expect(c.getByRole('textbox')).toHaveFocus();
    await userEvent.keyboard(chord);
    await expect(body.queryByRole('dialog')).toBeNull();
    await userEvent.tab();
    const button = c.getByRole('button', { name: 'Find a contact' });
    await expect(button).toHaveFocus();
    await userEvent.keyboard('{Shift>}' + chord + '{/Shift}');
    await expect(body.queryByRole('dialog')).toBeNull();
    button.addEventListener('keydown', (e) => e.preventDefault(), { once: true });
    const handled = new KeyboardEvent('keydown', {
      bubbles: true,
      cancelable: true,
      key: 'j',
      metaKey: mod === 'Meta',
      ctrlKey: mod === 'Control',
    });
    button.dispatchEvent(handled);
    await expect(body.queryByRole('dialog')).toBeNull();
    await userEvent.keyboard(chord);
    await body.findByRole('dialog');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(button).toHaveFocus());
  },
};
export const CustomTrigger: StoryObj = {
  render: () => (
    <CommandPalette
      shortcut={{ key: 'j', allowInEditable: true }}
      commands={directory}
      onSelect={() => {}}
      trigger={(props) => (
        <Button {...props} iconStart={<Icon name="search" />}>
          Find a dispatch
        </Button>
      )}
    />
  ),
  play: async ({ globals }) => {
    if (globals.kits === 'all') return;
    const body = within(document.body);
    await userEvent.tab();
    const trigger = body.getByRole('button', { name: 'Find a dispatch' });
    await expect(trigger).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(body.getByRole('searchbox')).toHaveFocus());
    await userEvent.keyboard(
      /Mac|iPhone|iPad|iPod/.test(navigator.platform) ? '{Meta>}j{/Meta}' : '{Control>}j{/Control}',
    );
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};
