import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { Icon } from '../icon/Icon';
import { Stack } from '../layout/Layout';
import { ListBoxItem, ListBoxSection } from '../listbox/ListBox';
import { Select } from './Select';

const meta = {
  title: 'Components/Select',
  component: Select,
  args: { label: 'Country', placeholder: 'Choose a country', onChange: fn() },
  argTypes: { size: { control: 'inline-radio', options: ['small', 'regular', 'large'] } },
  decorators: [(Story) => <div style={{ inlineSize: 'min(20rem, 88vw)' }}><Story /></div>],
  render: (args) => (
    <Select {...args}>
      <ListBoxItem id="au">Australia</ListBoxItem>
      <ListBoxItem id="de">Germany</ListBoxItem>
      <ListBoxItem id="jp">Japan</ListBoxItem>
      <ListBoxItem id="sg">Singapore</ListBoxItem>
      <ListBoxItem id="gb">United Kingdom</ListBoxItem>
      <ListBoxItem id="us">United States</ListBoxItem>
    </Select>
  ),
} satisfies Meta<typeof Select>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithValue: Story = {
  args: { defaultValue: 'sg', description: 'Sets the currency and tax on your invoices.' },
};

/** Open: an option's text sits exactly under the value in the field, and the chosen one is ticked. */
export const Open: Story = {
  args: { defaultValue: 'jp', defaultOpen: true },
  decorators: [(Story) => <div style={{ blockSize: '22rem' }}><Story /></div>],
};

export const Sizes: Story = {
  render: (args) => (
    <Stack gap="group">
      {(['small', 'regular', 'large'] as const).map((size) => (
        <Select key={size} {...args} size={size} label={size[0]!.toUpperCase() + size.slice(1)} defaultValue="de">
          <ListBoxItem id="de">Germany</ListBoxItem>
          <ListBoxItem id="jp">Japan</ListBoxItem>
        </Select>
      ))}
    </Stack>
  ),
};

export const States: Story = {
  render: (args) => (
    <Stack gap="group">
      <Select {...args} label="Required" isRequired>
        <ListBoxItem id="de">Germany</ListBoxItem>
      </Select>
      <Select {...args} label="Invalid" isInvalid errorMessage="Choose the country your company is registered in.">
        <ListBoxItem id="de">Germany</ListBoxItem>
      </Select>
      <Select {...args} label="Disabled" isDisabled defaultValue="de">
        <ListBoxItem id="de">Germany</ListBoxItem>
      </Select>
    </Stack>
  ),
};

/** Options can carry an icon and a second line. The field shows the icon and the label only. */
export const RichOptions: Story = {
  args: { label: 'Visibility', defaultValue: 'team', defaultOpen: true },
  decorators: [(Story) => <div style={{ blockSize: '18rem' }}><Story /></div>],
  render: (args) => (
    <Select {...args}>
      <ListBoxItem id="private" textValue="Private" icon={<Icon name="lock" />} description="Only you can open it.">Private</ListBoxItem>
      <ListBoxItem id="team" textValue="Team" icon={<Icon name="users" />} description="Everyone in Fabrication can edit.">Team</ListBoxItem>
      <ListBoxItem id="link" textValue="Public link" icon={<Icon name="globe" />} description="Anyone with the link can view.">Public link</ListBoxItem>
    </Select>
  ),
};

/** With several choices the options lead with checkboxes and the list stays open. */
export const Multiple: Story = {
  decorators: [(Story) => <div style={{ blockSize: '18rem' }}><Story /></div>],
  render: () => (
    <Select label="Lines" placeholder="Choose lines" selectionMode="multiple" defaultValue={['north', 'east']} defaultOpen>
      <ListBoxItem id="north">North line</ListBoxItem>
      <ListBoxItem id="south">South line</ListBoxItem>
      <ListBoxItem id="east">East line</ListBoxItem>
      <ListBoxItem id="paint" isDisabled>Paint shop</ListBoxItem>
    </Select>
  ),
};

export const Sections: Story = {
  args: { label: 'Time zone', placeholder: 'Choose a time zone', defaultValue: 'sin', defaultOpen: true },
  decorators: [(Story) => <div style={{ blockSize: '24rem' }}><Story /></div>],
  render: (args) => (
    <Select {...args}>
      <ListBoxSection title="Europe">
        <ListBoxItem id="lon">London</ListBoxItem>
        <ListBoxItem id="ber">Berlin</ListBoxItem>
      </ListBoxSection>
      <ListBoxSection title="Asia Pacific">
        <ListBoxItem id="sin">Singapore</ListBoxItem>
        <ListBoxItem id="tyo">Tokyo</ListBoxItem>
        <ListBoxItem id="syd">Sydney</ListBoxItem>
      </ListBoxSection>
    </Select>
  ),
};

/** Keyboard focus hugs the field, like a text field. */
export const Focus: Story = {
  args: { defaultValue: 'jp' },
  play: async ({ canvasElement }) => {
    // Shows the state in every kit at once. The keyboard journeys test the real thing.
    canvasElement.querySelectorAll('.able-Select-trigger').forEach((el) => el.setAttribute('data-focus-visible', 'true'));
  },
};

/** Journey: open with the keyboard, move, choose; focus returns to the field. Escape closes without changing anything. */
export const KeyboardSelect: Story = {
  tags: ['!autodocs'],
  decorators: [(Story) => <div style={{ blockSize: '22rem' }}><Story /></div>],
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    const trigger = canvas.getByRole('button', { name: /Country/ });
    await userEvent.tab();
    await waitFor(() => expect(trigger).toHaveFocus());
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await userEvent.keyboard('{Enter}');
    const list = await body.findByRole('listbox', { name: 'Country' });
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await waitFor(() => expect(within(list).getByRole('option', { name: 'Australia' })).toHaveFocus());
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    await expect(within(list).getByRole('option', { name: 'Japan' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(body.queryByRole('listbox')).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
    await expect(trigger).toHaveTextContent('Japan');
    await expect(args.onChange).toHaveBeenLastCalledWith('jp');

    await userEvent.keyboard('{ArrowDown}');
    const reopened = await body.findByRole('listbox');
    await waitFor(() => expect(reopened).toContainElement(document.activeElement as HTMLElement));
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(body.queryByRole('listbox')).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
    await expect(trigger).toHaveTextContent('Japan');
  },
};
