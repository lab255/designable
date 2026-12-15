import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { Stack } from '../layout/Layout';
import { TagField } from './TagField';

const meta = {
  title: 'Components/TagField',
  component: TagField,
  args: {
    label: 'Send the report to',
    description: 'Press Enter after each address, or paste a list.',
    placeholder: 'name@example.com',
    onChange: fn(),
    validateTag: (tag: string) => (/^\S+@\S+\.\S+$/.test(tag) ? null : `${tag} is not an email address.`),
  },
  argTypes: { size: { control: 'inline-radio', options: ['small', 'regular', 'large'] } },
  decorators: [(Story) => <div style={{ inlineSize: 'min(24rem, 100vw - 5rem)' }}><Story /></div>],
} satisfies Meta<typeof TagField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { defaultValue: ['priya@northfield.example', 'ops@northfield.example'] } };
export const Empty: Story = {};

export const Sizes: Story = {
  render: (args) => (
    <Stack gap="group">
      <TagField {...args} size="small" label="Small" defaultValue={['M6', 'Anodised']} validateTag={undefined} description={undefined} />
      <TagField {...args} label="Regular" defaultValue={['M6', 'Anodised']} validateTag={undefined} description={undefined} />
      <TagField {...args} size="large" label="Large" defaultValue={['M6', 'Anodised']} validateTag={undefined} description={undefined} />
    </Stack>
  ),
};

export const States: Story = {
  render: (args) => (
    <Stack gap="group">
      <TagField {...args} label="Invalid" isInvalid errorMessage="Add at least one person." />
      <TagField {...args} label="Disabled" isDisabled defaultValue={['ops@northfield.example']} />
      <TagField {...args} label="Read only" isReadOnly defaultValue={['ops@northfield.example']} />
    </Stack>
  ),
};

/** Journey: add, be refused, fix, paste a list, and take tags back out, all announced. */
export const AddAndRemove: Story = {
  tags: ['!autodocs'],
  play: async ({ canvasElement, args, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const field = canvas.getByRole('textbox', { name: 'Send the report to' });
    const status = canvas.getByRole('status');
    await userEvent.tab();
    await expect(field).toHaveFocus();
    await userEvent.keyboard('priya@northfield.example{Enter}');
    await expect(args.onChange).toHaveBeenLastCalledWith(['priya@northfield.example']);
    await waitFor(() => expect(status).toHaveTextContent('Added priya@northfield.example'));
    await userEvent.keyboard('ops{Enter}');
    await expect(field).toBeInvalid();
    await expect(field).toHaveAccessibleDescription(/ops is not an email address\./);
    await userEvent.keyboard('@northfield.example,');
    await expect(canvas.getAllByRole('row')).toHaveLength(2);
    await userEvent.paste('sam@northfield.example; lee@northfield.example');
    await expect(canvas.getAllByRole('row')).toHaveLength(4);
    await userEvent.keyboard('{Backspace}');
    await waitFor(() => expect(status).toHaveTextContent('Removed lee@northfield.example'));
    // Into the tags: one tab stop, arrow keys, Delete.
    const tags = canvas.getByRole('grid', { name: 'Send the report to, added' });
    while (canvasElement.ownerDocument.activeElement?.getAttribute('role') !== 'row') await userEvent.tab({ shift: true });
    await userEvent.keyboard('{Home}{Delete}');
    await waitFor(() => expect(status).toHaveTextContent('Removed priya@northfield.example'));
    await expect(args.onChange).toHaveBeenLastCalledWith(['ops@northfield.example', 'sam@northfield.example']);
    await waitFor(() => expect(tags.contains(canvasElement.ownerDocument.activeElement)).toBe(true));
  },
};
