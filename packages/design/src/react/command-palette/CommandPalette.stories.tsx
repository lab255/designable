'use client';
import { useState } from 'react';
import { useFilter } from 'react-aria-components';
import { Button, Icon, Inline, Stack, Text, Divider, ComboBox, ListBoxItem, Avatar, Tag, TagGroup } from '../index';
import { CommandPalette, type Command } from './CommandPalette';
import { expect, userEvent, within, waitFor } from 'storybook/test';
import type { StoryObj } from '@storybook/react-vite';
export default { title: 'Components/CommandPalette', component: CommandPalette };
/** Pages and actions with icons, people with avatars, and orders with a status tag and the line of their
 * note that matters. Every result can carry a description, tags, a snippet and a preview. */
const everything: Command[] = [
  {
    id: 'inbox',
    label: 'Inbox',
    description: '3 unread messages',
    group: 'Pages',
    leading: <Icon name="inbox" />,
    shortcut: 'G I',
    preview: 'Messages from couriers and customers. Three are waiting for a reply, the oldest since 09:40.',
  },
  {
    id: 'orders',
    label: 'Orders',
    description: '37 open · 5 ready for pickup',
    group: 'Pages',
    leading: <Icon name="package" />,
    shortcut: 'G O',
    preview: 'Every order, newest first. Filter by delivery status or customer, and save the view you use most.',
  },
  {
    id: 'setup',
    label: 'Set up dispatch',
    description: 'Bays, couriers and pickup hours',
    group: 'Actions',
    leading: <Icon name="settings" />,
    preview: 'Five steps, about ten minutes. You can stop after any step and pick up where you left off.',
  },
  {
    id: 'mara',
    label: 'Mara Chen',
    description: 'Customer · North Pier',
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
    preview: 'June coordinates weekday pickups from bays 1 and 2. On shift today until 17:30.',
  },
  {
    id: '4218',
    label: 'Order #4218',
    description: 'Mara Chen · USD 184.00',
    group: 'Orders',
    leading: <Icon name="truck" />,
    tags: ['Ready'],
    snippet: '“Leave the parcel at the desk on level three and ask reception for a signature.”',
    preview: 'Two parcels, 3.4 kg. Pickup at North Pier, bay 2, today at 16:00.',
  },
  {
    id: '4217',
    label: 'Order #4217',
    description: 'Finn Park · USD 72.50',
    group: 'Orders',
    leading: <Icon name="truck" />,
    tags: ['In transit'],
    snippet: '“Ring the side door; the front gate is locked after 18:00.”',
    preview: 'One parcel, 0.8 kg. With the courier since 11:15, expected by 15:30.',
  },
];
function Search({ preview }: { preview?: 'line' | 'pane' }) {
  const [label, set] = useState('');
  return (
    <>
      <CommandPalette
        preview={preview}
        commands={everything}
        recent={['orders']}
        search={async (q) =>
          everything.filter((c) =>
            [c.label, c.description, c.snippet, ...(c.tags ?? [])].join(' ').toLowerCase().includes(q.toLowerCase()),
          )
        }
        onSelect={(c) => set(c.label)}
      />
      <span role="status">{label}</span>
    </>
  );
}
/** A typeahead in one column: each result with its icon, title, tags and one line under the title. */
export const Default = { render: () => <Search /> };
/** `preview="pane"`: the description and the matched snippet in the list, and the highlighted result's
 * preview in a second pane when the dialog is wide enough. */
export const PreviewPane: StoryObj = {
  render: () => <Search preview="pane" />,
  play: async ({ globals }) => {
    if (globals.kits === 'all') return;
    const body = within(document.body);
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    const box = await body.findByRole('searchbox');
    await waitFor(() => expect(box).toHaveFocus());
    await userEvent.keyboard('{ArrowDown}');
    const preview = body.queryByRole('group', { name: 'Preview' });
    if (preview) await waitFor(() => expect(preview).toHaveTextContent('Every order, newest first'));
  },
};
/** Typing narrows the results; a match in a note shows as the snippet under the order. */
export const RichResults: StoryObj = {
  ...Default,
  play: async ({ globals }) => {
    if (globals.kits === 'all') return;
    const body = within(document.body);
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    const box = await body.findByRole('searchbox');
    await waitFor(() => expect(box).toHaveFocus());
    await userEvent.keyboard('level three');
    const item = await body.findByRole('menuitem', { name: /Order #4218/ });
    await expect(item).toHaveTextContent('Leave the parcel at the desk on level three');
    await expect(item).toHaveTextContent('Ready');
  },
};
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
        <CommandPalette shortcut commands={directory} preview="pane" onSelect={setChosen} />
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

const contacts: Command[] = [
  { id: 'mara', label: 'Mara Chen', description: 'Customer · North Pier', avatar: { initials: 'MC' }, group: 'People' },
  { id: 'june', label: 'June Park', description: 'Operations lead', avatar: { initials: 'JP' }, group: 'People' },
  { id: 'rui', label: 'Rui Tan', description: 'Driver · East Depot', avatar: { initials: 'RT' }, group: 'People' },
  { id: 'sam', label: 'Sam Nolan', description: 'Customer · Harbour Road', avatar: { initials: 'SN' }, group: 'People' },
  { id: 'finn', label: 'Finn Park', description: 'Night dispatcher', avatar: { initials: 'FP' }, group: 'People' },
];
function ControlledSearch() {
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState([contacts[1]!]);
  const [query, setQuery] = useState('');
  const { contains } = useFilter({ sensitivity: 'base' });
  // Exclude recipients before filtering so opening the full list cannot offer them again.
  const people = contacts.filter((person) => !chosen.some((recipient) => recipient.id === person.id));
  const matches = people.filter((person) => contains(person.label, query));
  const add = (person: Command) => {
    setChosen([...chosen, person]);
    setQuery('');
  };
  return (
    <Stack gap="sm" style={{ inlineSize: 'min(32rem, 100%)' }}>
      <Inline gap="sm" align="center" justify="between">
        <Text role="headline">Notify on delivery</Text>
        <Button
          aria-haspopup="dialog"
          size="small"
          iconStart={<Icon name="search" />}
          isDisabled={!people.length}
          onPress={() => setOpen(true)}
        >
          Browse contacts
        </Button>
      </Inline>
      <ComboBox
        label="Recipients"
        placeholder="Type a name"
        items={matches}
        prefix={<Icon name="search" />}
        value={chosen.at(-1)?.id ?? null}
        inputValue={query}
        onInputChange={setQuery}
        onChange={(key) => {
          const person = people.find((candidate) => candidate.id === key);
          if (person) add(person);
          else setQuery('');
        }}
        emptyState="All contacts added"
        renderInput={(props) => (
          <input
            {...props}
            onKeyDownCapture={(event) => {
              props.onKeyDownCapture?.(event);
              if (event.repeat || event.nativeEvent.isComposing || event.defaultPrevented) return;
              if (event.key === 'Backspace' && !query && chosen.length) {
                event.preventDefault();
                setChosen(chosen.slice(0, -1));
              }
              // A paste or single character can open the list before it highlights the first match.
              // Leave an explicit highlight to the combobox.
              if (event.key === 'Enter' && query.trim() && matches[0] &&
                  props['aria-expanded'] && !props['aria-activedescendant']) {
                event.preventDefault();
                event.stopPropagation();
                add(matches[0]);
              }
            }}
          />
        )}
      >
        {(person) => (
          <ListBoxItem textValue={person.label} description={person.description}>
            {person.label}
          </ListBoxItem>
        )}
      </ComboBox>
      <TagGroup
        aria-label="Recipients, chosen"
        data-react-aria-top-layer=""
        onRemove={(keys) => setChosen(chosen.filter((person) => !keys.has(person.id)))}
      >
        {chosen.map((person) => (
          <Tag key={person.id} id={person.id} textValue={person.label}>
            <Avatar name={person.label} size="small" decorative />
            {person.label}
          </Tag>
        ))}
      </TagGroup>
      <span className="able-visually-hidden" role="status" data-live-announcer="">
        {chosen.length ? chosen.map((person) => person.label).join(', ') : 'No recipients'}
      </span>
      <CommandPalette
        isOpen={open}
        onOpenChange={setOpen}
        shortcut={{ key: 'j' }}
        commands={people}
        onSelect={add}
      />
    </Stack>
  );
}
/** Type a name or browse the palette. Both add removable tags to the same recipients field. */
export const Controlled: StoryObj = {
  render: () => <ControlledSearch />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    const body = within(document.body);
    const mod = /Mac|iPhone|iPad|iPod/.test(navigator.platform) ? 'Meta' : 'Control';
    const chord = '{' + mod + '>}j{/' + mod + '}';
    await expect(c.queryByRole('button', { name: /Search/ })).toBeNull();
    const button = c.getByRole('button', { name: 'Browse contacts' });
    await tabUntil(button);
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
    // A palette choice joins the recipients already in the field.
    await userEvent.keyboard('{Enter}');
    const box = await body.findByRole('searchbox');
    await waitFor(() => expect(box).toHaveFocus());
    await userEvent.keyboard('Mara');
    await body.findByText('1 result');
    await userEvent.keyboard('{ArrowDown}{Enter}');
    await waitFor(() => expect(button).toHaveFocus());
    const recipients = c.getByRole('grid', { name: 'Recipients, chosen' });
    await expect(await within(recipients).findByRole('row', { name: 'Mara Chen' })).toBeVisible();
    await expect(within(recipients).getByRole('row', { name: 'June Park' })).toBeVisible();
    const input = c.getByRole('combobox', { name: 'Recipients' });
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull());
    await userEvent.click(input);
    await expect(input).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    const suggestions = await body.findByRole('listbox');
    await expect(within(suggestions).queryByRole('option', { name: /June Park|Mara Chen/ })).toBeNull();
    await userEvent.keyboard('Mara');
    await waitFor(() => expect(within(suggestions).getByText('No matches for “Mara”')).toBeVisible());
    await userEvent.keyboard('{Enter}');
    await expect(within(recipients).getByRole('row', { name: 'Mara Chen', hidden: true })).toBeVisible();
    await userEvent.clear(input);
    await userEvent.keyboard('Rui');
    const list = await body.findByRole('listbox');
    const option = await within(list).findByRole('option', { name: /Rui Tan/ });
    await waitFor(() => expect(input).toHaveAttribute('aria-activedescendant', option.id));
    await userEvent.keyboard('{Enter}');
    await expect(input).toHaveValue('');
    await waitFor(() => expect(input).toHaveAttribute('aria-expanded', 'false'));
    await expect(within(recipients).getByRole('row', { name: 'Rui Tan' })).toBeVisible();
    await userEvent.keyboard('{Backspace}');
    await expect(within(recipients).queryByRole('row', { name: 'Rui Tan', hidden: true })).toBeNull();
    await userEvent.keyboard('F');
    await body.findByRole('option', { name: /Finn Park/ });
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(within(recipients).getByRole('row', { name: 'Finn Park' })).toBeVisible());
    await userEvent.keyboard('{Backspace}');
    await userEvent.keyboard('Sam');
    await userEvent.click(await body.findByRole('option', { name: /Sam Nolan/ }));
    await waitFor(() => expect(input).toHaveAttribute('aria-expanded', 'false'));
    await expect(within(recipients).getByRole('row', { name: 'Sam Nolan' })).toBeVisible();
    await userEvent.keyboard('{Backspace}{Escape}');
    await expect(input).toHaveFocus();
    await expect(within(recipients).getAllByRole('row')).toHaveLength(2);
  },
};
async function tabUntil(target: HTMLElement) {
  for (let i = 0; i < 10 && document.activeElement !== target; i++) await userEvent.tab();
  await expect(target).toHaveFocus();
}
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
