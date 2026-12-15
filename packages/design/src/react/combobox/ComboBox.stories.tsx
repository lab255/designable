import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { Icon } from '../icon/Icon';
import { Stack } from '../layout/Layout';
import { ListBoxItem } from '../listbox/ListBox';
import { ComboBox } from './ComboBox';

const people = [
  { id: 'ada', name: 'Ada Okafor', team: 'Fabrication' },
  { id: 'ben', name: 'Ben Halvorsen', team: 'Quality' },
  { id: 'chen', name: 'Chen Jing', team: 'Fabrication' },
  { id: 'dara', name: 'Dara Singh', team: 'Maintenance' },
  { id: 'emeka', name: 'Emeka Nwosu', team: 'Quality' },
  { id: 'freya', name: 'Freya Lindqvist', team: 'Planning' },
];

const meta = {
  title: 'Components/ComboBox',
  component: ComboBox,
  args: { label: 'Assignee', placeholder: 'Search people', onChange: fn() },
  argTypes: { size: { control: 'inline-radio', options: ['small', 'regular', 'large'] } },
  decorators: [(Story) => <div style={{ inlineSize: 'min(20rem, 88vw)' }}><Story /></div>],
  render: (args) => (
    <ComboBox {...args} defaultItems={people}>
      {(person) => <ListBoxItem>{(person as (typeof people)[number]).name}</ListBoxItem>}
    </ComboBox>
  ),
} satisfies Meta<typeof ComboBox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithValue: Story = {
  args: { defaultValue: 'chen', description: 'They are notified when the work order opens.' },
};

/** Typing filters the list; each match can carry a second line. */
export const Filtering: Story = {
  args: { defaultInputValue: 'en', prefix: <Icon name="search" /> },
  decorators: [(Story) => <div style={{ blockSize: '20rem' }}><Story /></div>],
  render: (args) => (
    <ComboBox {...args} defaultItems={people}>
      {(person) => {
        const p = person as (typeof people)[number];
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

/** When nothing matches, the list says so instead of vanishing. */
export const NoMatches: Story = {
  decorators: [(Story) => <div style={{ blockSize: '12rem' }}><Story /></div>],
  play: async ({ canvasElement }) => {
    const input = within(canvasElement).getAllByRole('combobox', { name: 'Assignee' })[0]!;
    await userEvent.click(input);
    await userEvent.keyboard('zo');
    const empty = await within(canvasElement.ownerDocument.body).findByText('No matches');
    await waitFor(() => expect(empty).toBeVisible());
  },
};

export const States: Story = {
  render: (args) => (
    <Stack gap="group">
      <ComboBox {...args} label="Required" isRequired defaultItems={people}>
        {(person) => <ListBoxItem>{(person as (typeof people)[number]).name}</ListBoxItem>}
      </ComboBox>
      <ComboBox {...args} label="Invalid" isInvalid errorMessage="Choose someone who is on shift today." defaultItems={people} defaultValue="dara">
        {(person) => <ListBoxItem>{(person as (typeof people)[number]).name}</ListBoxItem>}
      </ComboBox>
      <ComboBox {...args} label="Disabled" isDisabled defaultItems={people} defaultValue="ada">
        {(person) => <ListBoxItem>{(person as (typeof people)[number]).name}</ListBoxItem>}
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
  play: async ({ canvasElement, args }) => {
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
