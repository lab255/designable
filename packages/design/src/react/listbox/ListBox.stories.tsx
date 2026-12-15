import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { Icon } from '../icon/Icon';
import { Button } from '../button/Button';
import { Stack } from '../layout/Layout';
import { ListBox, ListBoxEmpty, ListBoxItem, ListBoxSection } from './ListBox';

const meta = {
  title: 'Components/ListBox',
  component: ListBox,
  args: { 'aria-label': 'Sort by', selectionMode: 'single', onSelectionChange: fn() },
  argTypes: { selectionMode: { control: 'inline-radio', options: ['none', 'single', 'multiple'] } },
  parameters: { width: '18rem' },
  decorators: [(Story, { parameters }) => <div style={{ inlineSize: '100%', maxInlineSize: parameters.width }}><Story /></div>],
  render: (args) => (
    <ListBox {...args}>
      <ListBoxItem id="recent">Recently updated</ListBoxItem>
      <ListBoxItem id="name">Name</ListBoxItem>
      <ListBoxItem id="owner">Owner</ListBoxItem>
      <ListBoxItem id="size">Size</ListBoxItem>
    </ListBox>
  ),
} satisfies Meta<typeof ListBox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { defaultSelectedKeys: ['recent'] } };

/** With several selections, every option leads with a checkbox. */
export const Multiple: Story = {
  args: { 'aria-label': 'Columns', selectionMode: 'multiple', defaultSelectedKeys: ['status', 'owner'] },
  render: (args) => (
    <ListBox {...args}>
      <ListBoxItem id="status">Status</ListBoxItem>
      <ListBoxItem id="owner">Owner</ListBoxItem>
      <ListBoxItem id="due">Due date</ListBoxItem>
      <ListBoxItem id="estimate" isDisabled>Estimate</ListBoxItem>
    </ListBox>
  ),
};

export const IconsAndDescriptions: Story = {
  args: { 'aria-label': 'Visibility', defaultSelectedKeys: ['team'] },
  render: (args) => (
    <ListBox {...args}>
      <ListBoxItem id="private" icon={<Icon name="lock" />} description="Only you can open it.">Private</ListBoxItem>
      <ListBoxItem id="team" icon={<Icon name="users" />} description="Everyone in Fabrication can edit.">Team</ListBoxItem>
      <ListBoxItem id="link" icon={<Icon name="globe" />} description="Anyone with the link can view.">Public link</ListBoxItem>
    </ListBox>
  ),
};

export const Sections: Story = {
  args: { 'aria-label': 'Time zone', defaultSelectedKeys: ['lon'] },
  render: (args) => (
    <ListBox {...args}>
      <ListBoxSection title="Europe">
        <ListBoxItem id="lon">London</ListBoxItem>
        <ListBoxItem id="ber">Berlin</ListBoxItem>
      </ListBoxSection>
      <ListBoxSection title="Asia Pacific">
        <ListBoxItem id="sin">Singapore</ListBoxItem>
        <ListBoxItem id="tyo">Tokyo</ListBoxItem>
        <ListBoxItem id="syd">Sydney</ListBoxItem>
      </ListBoxSection>
    </ListBox>
  ),
};

/** A list fills whatever holds it: long labels wrap, and marks stay level with the first line. */
export const FullWidth: Story = {
  args: { 'aria-label': 'Assign to', selectionMode: 'multiple', defaultSelectedKeys: ['press'] },
  parameters: { layout: 'fullscreen', width: 'none' },
  decorators: [(Story) => <div style={{ padding: 'var(--able-space-xl)' }}><Story /></div>],
  render: (args) => (
    <ListBox {...args} style={{ inlineSize: '100%' }}>
      <ListBoxItem id="press" icon={<Icon name="cpu" />} description="Hall 2, beside the goods lift. Serviced in March; due again in September.">Hydraulic press</ListBoxItem>
      <ListBoxItem id="laser" icon={<Icon name="bolt" />} description="Hall 1.">Laser cutter</ListBoxItem>
      <ListBoxItem id="oven" icon={<Icon name="layers" />}>Curing oven for powder-coated parts over two metres long</ListBoxItem>
    </ListBox>
  ),
};

/** Nothing to choose yet: the list says what belongs here, and the button that adds it stands beside the list. */
export const Empty: Story = {
  args: {
    'aria-label': 'Saved filters',
    emptyState: <ListBoxEmpty icon="bookmark" title="No saved filters yet" description="Save a search to run it again from here." />,
  },
  render: (args) => (
    <Stack gap="control">
      <ListBox {...args}>{[]}</ListBox>
      <Button iconStart={<Icon name="add" />} fullWidth>Save current search</Button>
    </Stack>
  ),
};

/** Keyboard focus is a ring with no fill behind it, so it never reads as selection. */
export const Focus: Story = {
  args: { defaultSelectedKeys: ['recent'] },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findAllByRole('option', { name: 'Name' });
    // Shows the state in every kit at once. The keyboard journeys test the real thing.
    canvasElement.querySelectorAll('.able-ListBoxItem:nth-child(2)').forEach((el) => el.setAttribute('data-focus-visible', 'true'));
  },
};

/** Journey: one tab stop; arrows move, typing finds, Enter chooses. */
export const KeyboardSelect: Story = {
  tags: ['!autodocs'],
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const list = canvas.getByRole('listbox', { name: 'Sort by' });
    const first = await canvas.findByRole('option', { name: 'Recently updated' });
    await userEvent.tab();
    await waitFor(() => expect(first).toHaveFocus());
    await expect(list).toContainElement(document.activeElement as HTMLElement);
    await userEvent.keyboard('{ArrowDown}');
    await expect(canvas.getByRole('option', { name: 'Name' })).toHaveFocus();
    await userEvent.keyboard('{End}');
    await expect(canvas.getByRole('option', { name: 'Size' })).toHaveFocus();
    await userEvent.keyboard('o');
    const owner = canvas.getByRole('option', { name: 'Owner' });
    await expect(owner).toHaveFocus();
    // Enter, not Space: straight after typing, Space would still count as part of the search.
    await userEvent.keyboard('{Enter}');
    await expect(owner).toHaveAttribute('aria-selected', 'true');
    await expect(args.onSelectionChange).toHaveBeenCalled();
  },
};
