import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { Avatar } from '../avatar/Avatar';
import { TextField } from '../field/TextField';
import { Icon, type IconName } from '../icon/Icon';
import { Stack } from '../layout/Layout';
import { ListBoxItem } from '../listbox/ListBox';
import { ComboBox } from './ComboBox';

const people = [
  { id: 'ada', name: 'Ada Okafor', team: 'Fabrication', role: 'Shift lead, Fabrication' },
  { id: 'ben', name: 'Ben Halvorsen', team: 'Quality', role: 'Quality engineer' },
  { id: 'chen', name: 'Chen Jing', team: 'Fabrication', role: 'Welder' },
  { id: 'dara', name: 'Dara Singh', team: 'Maintenance', role: 'Maintenance technician' },
  { id: 'emeka', name: 'Emeka Nwosu', team: 'Quality', role: 'Inspector' },
  { id: 'freya', name: 'Freya Lindqvist', team: 'Planning', role: 'Production planner' },
  { id: 'gita', name: 'Gita Raman', team: 'Planning', role: 'Materials buyer' },
  { id: 'hugo', name: 'Hugo Marchetti', team: 'Maintenance', role: 'Electrician' },
];
type Person = (typeof people)[number];

const categories: { id: string; name: string; icon: IconName }[] = [
  { id: 'electrical', name: 'Electrical', icon: 'bolt' },
  { id: 'mechanical', name: 'Mechanical', icon: 'settings' },
  { id: 'controls', name: 'Controls and software', icon: 'code' },
  { id: 'safety', name: 'Safety', icon: 'shield' },
  { id: 'logistics', name: 'Logistics', icon: 'truck' },
  { id: 'facilities', name: 'Facilities', icon: 'building' },
];

const person = (p: Person) => <ListBoxItem textValue={p.name}>{p.name}</ListBoxItem>;
const personWithAvatar = (p: Person) => (
  <ListBoxItem textValue={p.name} description={p.role} media={<Avatar name={p.name} size="small" decorative />}>{p.name}</ListBoxItem>
);

const meta = {
  title: 'Components/ComboBox',
  component: ComboBox,
  args: { label: 'Assignee', placeholder: 'Search people', onChange: fn() },
  argTypes: { size: { control: 'inline-radio', options: ['small', 'regular', 'large'] } },
  decorators: [(Story) => <div style={{ inlineSize: '100%', maxInlineSize: '20rem' }}><Story /></div>],
  render: (args) => (
    <ComboBox {...args} defaultItems={people}>
      {(p) => person(p as Person)}
    </ComboBox>
  ),
} satisfies Meta<typeof ComboBox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithValue: Story = {
  args: { defaultValue: 'chen', description: 'They are notified when the work order opens.' },
};

export const Sizes: Story = {
  render: (args) => (
    <Stack gap="group">
      {(['small', 'regular', 'large'] as const).map((size) => (
        <ComboBox key={size} {...args} size={size} label={size[0]!.toUpperCase() + size.slice(1)} defaultItems={people} defaultValue="freya">
          {(p) => personWithAvatar(p as Person)}
        </ComboBox>
      ))}
      <ComboBox size="small" label="Small, several" selectionMode="multiple" placeholder="Add people" defaultItems={people} defaultValue={['ada', 'freya']}>
        {(p) => personWithAvatar(p as Person)}
      </ComboBox>
      <ComboBox size="large" label="Large, several" selectionMode="multiple" placeholder="Add people" defaultItems={people} defaultValue={['ada', 'freya']}>
        {(p) => personWithAvatar(p as Person)}
      </ComboBox>
    </Stack>
  ),
};

/** Typing filters the list; each match can carry a second line. */
export const Filtering: Story = {
  args: { defaultInputValue: 'en', prefix: <Icon name="search" /> },
  decorators: [(Story) => <div style={{ blockSize: '20rem' }}><Story /></div>],
  render: (args) => (
    <ComboBox {...args} defaultItems={people}>
      {(item) => {
        const p = item as Person;
        return <ListBoxItem textValue={p.name} description={p.team}>{p.name}</ListBoxItem>;
      }}
    </ComboBox>
  ),
  play: async ({ canvasElement }) => {
    // Open the list as a person would, by typing into the field.
    const input = within(canvasElement).getAllByRole('combobox', { name: 'Assignee' })[0]!;
    await userEvent.click(input);
    await userEvent.keyboard('{Backspace}n');
    await within(canvasElement.ownerDocument.body).findByRole('listbox');
  },
};

/** Options can lead with an icon; the chosen one's icon stays in the field. Until there is a choice, a quiet placeholder holds its place. */
export const WithIcons: Story = {
  args: { label: 'Category', placeholder: 'Choose a category' },
  render: (args) => (
    <Stack gap="group">
      <ComboBox {...args} defaultItems={categories} defaultValue="electrical">
        {(item) => {
          const c = item as (typeof categories)[number];
          return <ListBoxItem textValue={c.name} media={<Icon name={c.icon} />}>{c.name}</ListBoxItem>;
        }}
      </ComboBox>
      <ComboBox {...args} label="Category, not chosen yet" defaultItems={categories}>
        {(item) => {
          const c = item as (typeof categories)[number];
          return <ListBoxItem textValue={c.name} media={<Icon name={c.icon} />}>{c.name}</ListBoxItem>;
        }}
      </ComboBox>
    </Stack>
  ),
};

/** People with a portrait and their role. The chosen person's portrait leads the field. */
export const WithAvatars: Story = {
  args: { label: 'Owner', placeholder: 'Search people', description: 'The owner signs off the work order.' },
  render: (args) => (
    <Stack gap="group">
      <ComboBox {...args} defaultItems={people} defaultValue="freya">
        {(p) => personWithAvatar(p as Person)}
      </ComboBox>
      <ComboBox {...args} label="Reviewer" description={undefined} defaultItems={people}>
        {(p) => personWithAvatar(p as Person)}
      </ComboBox>
    </Stack>
  ),
};

/** The open list: a portrait beside each name and role. React Aria hides the rest of the page from screen readers while a list is open, so this field stands alone. */
export const WithAvatarsOpen: Story = {
  args: { label: 'Reviewer', placeholder: 'Search people' },
  decorators: [(Story) => <div style={{ blockSize: '28rem' }}><Story /></div>],
  render: (args) => (
    <ComboBox {...args} defaultItems={people}>
      {(p) => personWithAvatar(p as Person)}
    </ComboBox>
  ),
  play: async ({ canvasElement, globals }) => {
    // One open list at a time: under all six kits the story shows the closed field.
    if (globals.kits === 'all') return;
    const input = within(canvasElement).getByRole('combobox', { name: 'Reviewer' });
    await userEvent.click(input);
    await userEvent.keyboard('{ArrowDown}');
    await within(canvasElement.ownerDocument.body).findByRole('listbox');
  },
  tags: ['!autodocs'],
};

/** Several people at once. Each choice is a pill; the list stays open and ticks what is chosen. */
export const Multiple: Story = {
  args: { label: 'Assignees', placeholder: 'Add people', selectionMode: 'multiple', defaultValue: ['ada', 'freya'], name: 'assignees' },
  render: (args) => (
    <ComboBox {...args} defaultItems={people}>
      {(p) => personWithAvatar(p as Person)}
    </ComboBox>
  ),
};

/** Many choices in a narrow field: the pills wrap and the field grows downwards, never sideways. */
export const MultipleWrapping: Story = {
  args: { label: 'Notify', placeholder: 'Add people', selectionMode: 'multiple', defaultValue: ['ada', 'ben', 'dara', 'freya', 'gita', 'hugo'] },
  decorators: [(Story) => <div style={{ inlineSize: '100%', maxInlineSize: '16rem' }}><Story /></div>],
  render: (args) => (
    <ComboBox {...args} defaultItems={people}>
      {(p) => personWithAvatar(p as Person)}
    </ComboBox>
  ),
};

/** The open list, choosing several: a leading checkbox, then the portrait, then the name. */
export const MultipleOpen: Story = {
  ...Multiple,
  decorators: [(Story) => <div style={{ blockSize: '30rem' }}><Story /></div>],
  tags: ['!autodocs'],
  play: async ({ canvasElement, globals }) => {
    // One open list at a time: under all six kits the story shows the closed field.
    if (globals.kits === 'all') return;
    const input = within(canvasElement).getAllByRole('combobox', { name: 'Assignees' })[0]!;
    await userEvent.click(input);
    await userEvent.keyboard('{ArrowDown}');
    await within(canvasElement.ownerDocument.body).findByRole('listbox');
  },
};

/** Options still arriving: what has loaded stays usable above a loading row. The field shows a quiet spinner in the chevron's place. */
export const Loading: Story = {
  decorators: [(Story) => <div style={{ blockSize: '16rem' }}><Story /></div>],
  render: (args) => (
    <ComboBox {...args} isLoading defaultItems={people.slice(0, 3)}>
      {(p) => person(p as Person)}
    </ComboBox>
  ),
  tags: ['!autodocs'],
  play: async ({ canvasElement, globals }) => {
    // One open list at a time: under all six kits the story shows the closed field.
    if (globals.kits === 'all') return;
    const input = within(canvasElement).getAllByRole('combobox', { name: 'Assignee' })[0]!;
    await userEvent.click(input);
    await userEvent.keyboard('{ArrowDown}');
    const list = await within(canvasElement.ownerDocument.body).findByRole('listbox');
    await waitFor(() => expect(within(list).getByText('Loading…')).toBeVisible());
  },
};

/**
 * Where the spinner goes while options load. With nothing at the start of the
 * field it takes the chevron's place, at the chevron's size. With a portrait
 * or an icon there, it takes that slot instead. Neither slot changes size, so
 * nothing moves when loading ends.
 */
export const LoadingInField: Story = {
  render: () => (
    <Stack gap="group">
      <ComboBox label="Assignee" placeholder="Search people" isLoading defaultItems={people.slice(0, 3)}>
        {(p) => person(p as Person)}
      </ComboBox>
      <ComboBox label="Reviewer" placeholder="Search people" isLoading defaultItems={people.slice(0, 3)} defaultValue="ada">
        {(p) => personWithAvatar(p as Person)}
      </ComboBox>
      <ComboBox label="Team" placeholder="Search teams" prefix={<Icon name="search" />} isLoading defaultItems={people.slice(0, 3)}>
        {(p) => person(p as Person)}
      </ComboBox>
      <ComboBox label="Watchers" placeholder="Add people" selectionMode="multiple" isLoading defaultItems={people.slice(0, 3)} defaultValue={['ben']}>
        {(p) => personWithAvatar(p as Person)}
      </ComboBox>
    </Stack>
  ),
};

/** `spinnerVariant` draws the loading spinners as dots or slashes instead of the kit's default. */
export const LoadingSpinnerStyles: Story = {
  render: () => (
    <Stack gap="group">
      <ComboBox label="Assignee" placeholder="Search people" isLoading spinnerVariant="dots" defaultItems={people.slice(0, 3)}>
        {(p) => person(p as Person)}
      </ComboBox>
      <ComboBox label="Team" placeholder="Search teams" prefix={<Icon name="search" />} isLoading spinnerVariant="slashes" defaultItems={people.slice(0, 3)}>
        {(p) => person(p as Person)}
      </ComboBox>
    </Stack>
  ),
};

/** Nothing to choose from at all. */
export const Empty: Story = {
  args: { label: 'Shift', placeholder: 'Search shifts' },
  decorators: [(Story) => <div style={{ blockSize: '12rem' }}><Story /></div>],
  render: (args) => <ComboBox {...args} defaultItems={[] as Person[]}>{(p) => person(p as Person)}</ComboBox>,
  tags: ['!autodocs'],
  play: async ({ canvasElement, globals }) => {
    // One open list at a time: under all six kits the story shows the closed field.
    if (globals.kits === 'all') return;
    const input = within(canvasElement).getAllByRole('combobox', { name: 'Shift' })[0]!;
    await userEvent.click(input);
    await userEvent.keyboard('{ArrowDown}');
    const list = await within(canvasElement.ownerDocument.body).findByRole('listbox');
    await waitFor(() => expect(within(list).getByText('Nothing to choose from')).toBeVisible());
  },
};

/** When nothing matches, the list says what was typed instead of vanishing. */
export const NoMatches: Story = {
  decorators: [(Story) => <div style={{ blockSize: '12rem' }}><Story /></div>],
  play: async ({ canvasElement }) => {
    const input = within(canvasElement).getAllByRole('combobox', { name: 'Assignee' })[0]!;
    await userEvent.click(input);
    await userEvent.keyboard('zo');
    const empty = await within(canvasElement.ownerDocument.body).findByText('No matches for “zo”');
    await waitFor(() => expect(empty).toBeVisible());
  },
};

const initialLabels = [
  { id: 'urgent', name: 'Urgent' },
  { id: 'customer', name: 'Customer request' },
  { id: 'review', name: 'Needs review' },
  { id: 'blocked', name: 'Blocked' },
  { id: 'rework', name: 'Rework' },
  { id: 'audit', name: 'Audit' },
];

function LabelPicker() {
  const [labels, setLabels] = useState(initialLabels);
  const [chosen, setChosen] = useState<string[]>(['urgent']);
  return (
    <ComboBox
      label="Labels"
      placeholder="Add a label"
      selectionMode="multiple"
      name="labels"
      defaultItems={labels}
      value={chosen}
      onChange={(keys) => setChosen(keys.map(String))}
      onCreate={(text) => {
        const id = text.toLowerCase().replace(/\W+/g, '-');
        setLabels((all) => [...all, { id, name: text }]);
        setChosen((keys) => [...keys, id]);
      }}
    >
      {(item) => <ListBoxItem textValue={item.name} media={<Icon name="tag" />}>{item.name}</ListBoxItem>}
    </ComboBox>
  );
}

/** Typing something new offers to create it. Here the new label is added and chosen at once. */
export const Create: Story = {
  decorators: [(Story) => <div style={{ blockSize: '16rem' }}><Story /></div>],
  render: () => <LabelPicker />,
  tags: ['!autodocs'],
  play: async ({ canvasElement, globals }) => {
    // One open list at a time: under all six kits the story shows the closed field.
    if (globals.kits === 'all') return;
    const input = within(canvasElement).getAllByRole('combobox', { name: 'Labels' })[0]!;
    await userEvent.click(input);
    await userEvent.keyboard('re');
    await within(canvasElement.ownerDocument.body).findByRole('option', { name: 'Create “re”' });
  },
};

export const States: Story = {
  render: (args) => (
    <Stack gap="group">
      <ComboBox {...args} label="Required" isRequired defaultItems={people}>
        {(p) => person(p as Person)}
      </ComboBox>
      <ComboBox {...args} label="Invalid" isInvalid errorMessage="Choose someone who is on shift today." defaultItems={people} defaultValue="dara">
        {(p) => person(p as Person)}
      </ComboBox>
      <ComboBox {...args} label="Disabled" isDisabled defaultItems={people} defaultValue="ada">
        {(p) => person(p as Person)}
      </ComboBox>
      <ComboBox {...args} label="Read only" isReadOnly defaultItems={people} defaultValue="freya">
        {(p) => personWithAvatar(p as Person)}
      </ComboBox>
    </Stack>
  ),
};

/** Several choices: invalid, disabled and read only. Disabled and read-only pills have no remove buttons. */
export const MultipleStates: Story = {
  args: { selectionMode: 'multiple', placeholder: 'Add people' },
  render: (args) => (
    <Stack gap="group">
      <ComboBox {...args} label="Inspectors" isRequired isInvalid errorMessage="Choose at least one inspector." defaultItems={people}>
        {(p) => personWithAvatar(p as Person)}
      </ComboBox>
      <ComboBox {...args} label="Disabled" isDisabled defaultItems={people} defaultValue={['ben', 'emeka']}>
        {(p) => personWithAvatar(p as Person)}
      </ComboBox>
      <ComboBox {...args} label="Read only" isReadOnly defaultItems={people} defaultValue={['ben', 'emeka']}>
        {(p) => personWithAvatar(p as Person)}
      </ComboBox>
    </Stack>
  ),
};

/** Keyboard focus hugs the field; the chevron shares its ring. */
export const Focus: Story = {
  args: { defaultValue: 'chen' },
  play: async ({ canvasElement }) => {
    // Shows the state in every kit at once. The keyboard journeys test the real thing.
    canvasElement.querySelectorAll('.able-Field-control').forEach((el) => el.setAttribute('data-focus-visible', 'true'));
  },
};

/** Journey: type to filter, arrow to a match, Enter to choose; Escape closes the list and focus never leaves the field. */
export const KeyboardFilter: Story = {
  tags: ['!autodocs'],
  decorators: [(Story) => <div style={{ blockSize: '20rem' }}><Story /></div>],
  play: async ({ canvasElement, args, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    const input = canvas.getByRole('combobox', { name: 'Assignee' });
    await userEvent.tab();
    await expect(input).toHaveFocus();
    await expect(input).toHaveAttribute('aria-expanded', 'false');

    await userEvent.keyboard('fr');
    const list = await body.findByRole('listbox');
    await expect(input).toHaveAttribute('aria-expanded', 'true');
    await expect(within(list).getAllByRole('option')).toHaveLength(1);
    await userEvent.keyboard('{ArrowDown}');
    await expect(input).toHaveAttribute('aria-activedescendant', within(list).getByRole('option', { name: /Freya Lindqvist/ }).id);
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(body.queryByRole('listbox')).not.toBeInTheDocument());
    await expect(input).toHaveValue('Freya Lindqvist');
    await expect(input).toHaveFocus();
    await expect(args.onChange).toHaveBeenLastCalledWith('freya');

    await userEvent.keyboard('{ArrowDown}');
    await body.findByRole('listbox');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(body.queryByRole('listbox')).not.toBeInTheDocument());
    await expect(input).toHaveFocus();
  },
};

/** Journey: choose several by keyboard. The list stays open, each choice is announced, Backspace takes the last one back, and the form gets one value per person. */
export const KeyboardMultiple: Story = {
  args: { label: 'Assignees', placeholder: 'Add people', selectionMode: 'multiple', name: 'assignees' },
  tags: ['!autodocs'],
  decorators: [(Story) => <div style={{ blockSize: '24rem' }}><form>{Story()}</form></div>],
  render: (args) => (
    <ComboBox {...args} defaultItems={people}>
      {(p) => personWithAvatar(p as Person)}
    </ComboBox>
  ),
  play: async ({ canvasElement, args, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    const input = canvas.getByRole('combobox', { name: 'Assignees' });
    const status = canvas.getByRole('status');
    const form = canvasElement.querySelector('form')!;
    const submitted = () => new FormData(form).getAll('assignees');
    await expect(submitted()).toEqual([]);

    await userEvent.tab();
    await expect(input).toHaveFocus();
    await userEvent.keyboard('fr');
    const list = await body.findByRole('listbox');
    // The top match is highlighted as soon as there is one: Enter takes it.
    await waitFor(() => expect(input).toHaveAttribute('aria-activedescendant', within(list).getByRole('option', { name: /Freya Lindqvist/ }).id));
    await userEvent.keyboard('{Enter}');
    await expect(args.onChange).toHaveBeenLastCalledWith(['freya']);
    await waitFor(() => expect(status).toHaveTextContent('Added Freya Lindqvist'));
    // The list stays open, the text clears, and the choice is ticked in place.
    await expect(list).toBeInTheDocument();
    await expect(input).toHaveValue('');
    await expect(input).toHaveFocus();
    await expect(within(list).getByRole('option', { name: /Freya Lindqvist/ })).toHaveAttribute('aria-selected', 'true');
    // While the list is open, React Aria hides the rest of the page from assistive technology, pills included.
    await expect(canvas.getByRole('row', { name: 'Freya Lindqvist', hidden: true })).toBeInTheDocument();

    await userEvent.keyboard('dara');
    await waitFor(() => expect(input.getAttribute('aria-activedescendant')).toBe(within(list).getByRole('option', { name: /Dara Singh/ }).id));
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(status).toHaveTextContent('Added Dara Singh'));
    await expect(submitted()).toEqual(['freya', 'dara']);
    await expect(canvas.getAllByRole('row', { hidden: true })).toHaveLength(2);

    await userEvent.keyboard('{Backspace}');
    await waitFor(() => expect(status).toHaveTextContent('Removed Dara Singh'));
    await expect(args.onChange).toHaveBeenLastCalledWith(['freya']);
    await expect(submitted()).toEqual(['freya']);

    // Back to the pills: Shift + Tab, then Delete removes; with none left, focus returns to the text.
    await userEvent.keyboard('{Escape}');
    while (canvasElement.ownerDocument.activeElement?.getAttribute('role') !== 'row') await userEvent.tab({ shift: true });
    await expect(canvas.getByRole('row', { name: 'Freya Lindqvist' })).toHaveFocus();
    await userEvent.keyboard('{Delete}');
    await waitFor(() => expect(status).toHaveTextContent('Removed Freya Lindqvist'));
    await waitFor(() => expect(input).toHaveFocus());
    await expect(submitted()).toEqual([]);
  },
};

/** Journey: type a label that does not exist, choose "Create", and it becomes a pill; the list stays open for more. */
export const KeyboardCreate: Story = {
  tags: ['!autodocs'],
  decorators: [(Story) => <div style={{ blockSize: '20rem' }}><Story /></div>],
  render: () => <LabelPicker />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    const input = canvas.getByRole('combobox', { name: 'Labels' });
    const status = canvas.getByRole('status');
    // The pills come first in tab order, as in a TagField; the label goes straight to the text.
    await userEvent.click(canvas.getByText('Labels'));
    await expect(input).toHaveFocus();
    await userEvent.keyboard('Paint shop');
    const list = await body.findByRole('listbox');
    const create = within(list).getByRole('option', { name: 'Create “Paint shop”' });
    await expect(within(list).getAllByRole('option')).toHaveLength(1);
    await userEvent.keyboard('{ArrowDown}');
    await expect(input).toHaveAttribute('aria-activedescendant', create.id);
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(canvas.getByRole('row', { name: 'Paint shop', hidden: true })).toBeInTheDocument());
    await waitFor(() => expect(status).toHaveTextContent('Added Paint shop'));
    await expect(input).toHaveValue('');
    await expect(input).toHaveFocus();

    // An exact match is chosen, not created again.
    await userEvent.keyboard('blocked');
    await waitFor(() => expect(within(body.getByRole('listbox')).queryByRole('option', { name: /Create/ })).not.toBeInTheDocument());
    await userEvent.keyboard('{ArrowDown}{Enter}');
    await waitFor(() => expect(status).toHaveTextContent('Added Blocked'));
    await expect(canvas.getAllByRole('row', { hidden: true }).map((row) => row.textContent)).toEqual(['Urgent', 'Paint shop', 'Blocked']);
  },
};

/**
 * Journey: the keys while typing a name.
 *
 * | Key | With text typed | With nothing typed |
 * | --- | --- | --- |
 * | Typing | Filters, and highlights the top match | Filters |
 * | Enter | Takes the highlighted option | Takes the highlighted option, if any |
 * | Tab | Takes the top match, then moves on | Moves on |
 * | Down, Up | Move the highlight | Open the list, then move |
 * | Space | A space, since names have them | Toggles the option the arrows rest on |
 *
 * Space toggles only after an arrow key moved the highlight; any typed
 * character makes it a space again. The same keys work with one choice.
 */
export const KeyboardTypeAhead: Story = {
  args: { label: 'Reviewers', placeholder: 'Add people', selectionMode: 'multiple' },
  tags: ['!autodocs'],
  decorators: [(Story) => <div style={{ blockSize: '26rem' }}>{Story()}</div>],
  render: (args) => (
    <Stack gap="group">
      <ComboBox {...args} defaultItems={people}>
        {(p) => personWithAvatar(p as Person)}
      </ComboBox>
      <TextField label="Note to reviewers" />
    </Stack>
  ),
  play: async ({ canvasElement, args, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    const input = canvas.getByRole('combobox', { name: 'Reviewers' });
    const note = canvas.getByRole('textbox', { name: 'Note to reviewers' });

    // Part of a name, then Tab: the top match is taken and focus moves on.
    await userEvent.tab();
    await userEvent.keyboard('hal');
    const list = await body.findByRole('listbox');
    await waitFor(() => expect(input).toHaveAttribute('aria-activedescendant', within(list).getByRole('option', { name: /Ben Halvorsen/ }).id));
    await userEvent.tab();
    await expect(args.onChange).toHaveBeenLastCalledWith(['ben']);
    await waitFor(() => expect(note).toHaveFocus());

    // Back again. A space after typed letters is part of the name.
    await userEvent.tab({ shift: true });
    await expect(input).toHaveFocus();
    await userEvent.keyboard('ada ');
    await expect(input).toHaveValue('ada ');
    const again = await body.findByRole('listbox');
    await waitFor(() => expect(input).toHaveAttribute('aria-activedescendant', within(again).getByRole('option', { name: /Ada Okafor/ }).id));
    await userEvent.keyboard('{Enter}');
    await expect(args.onChange).toHaveBeenLastCalledWith(['ben', 'ada']);
    await expect(input).toHaveValue('');

    // After an arrow key, Space toggles the highlighted option instead of typing.
    const ben = within(again).getByRole('option', { name: /Ben Halvorsen/ }).id;
    for (let step = 0; step < 4 && input.getAttribute('aria-activedescendant') !== ben; step += 1) await userEvent.keyboard('{ArrowDown}');
    await expect(input).toHaveAttribute('aria-activedescendant', ben);
    await userEvent.keyboard(' ');
    await expect(args.onChange).toHaveBeenLastCalledWith(['ada']);
    await expect(input).toHaveValue('');
    await userEvent.keyboard(' ');
    await expect(args.onChange).toHaveBeenLastCalledWith(['ada', 'ben']);

    // With nothing typed, Tab only moves on, even with the highlight resting on an option.
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.tab();
    await waitFor(() => expect(note).toHaveFocus());
    await expect(args.onChange).toHaveBeenLastCalledWith(['ada', 'ben']);
  },
};
