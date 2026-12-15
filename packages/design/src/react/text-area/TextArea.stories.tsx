import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Stack } from '../layout/Layout';
import { TextArea } from './TextArea';

const meta = {
  title: 'Components/TextArea',
  component: TextArea,
  args: { label: 'Notes for the engineer', description: 'Where to park, who to ask for, anything that helps.' },
  argTypes: { size: { control: 'inline-radio', options: ['small', 'regular', 'large'] } },
  decorators: [(Story) => <div style={{ inlineSize: 'min(22rem, 100vw - 5rem)' }}><Story /></div>],
} satisfies Meta<typeof TextArea>;

export default meta;
type Story = StoryObj<typeof meta>;

const note = 'Use the loading bay on Foundry Lane. Reception opens at 7:30; before that, ring the bell by the blue door and ask for Priya.\n\nThe machine is on the second floor and the lift is out of order until Friday.';

export const Default: Story = {};

export const Grown: Story = { args: { defaultValue: note } };

export const Capped: Story = { args: { defaultValue: note, maxRows: 4, description: 'Grows to four lines, then scrolls.' } };

export const Limit: Story = {
  render: (args) => (
    <Stack gap="group">
      <TextArea {...args} characterLimit={280} defaultValue="Use the loading bay on Foundry Lane." />
      <TextArea {...args} label="Over the limit" characterLimit={40} validationBehavior="aria" defaultValue="Use the loading bay on Foundry Lane, then ring the bell." />
      <TextArea {...args} label="No help text" description={undefined} characterLimit={280} />
    </Stack>
  ),
};

export const States: Story = {
  render: (args) => (
    <Stack gap="group">
      <TextArea {...args} label="Required" isRequired minRows={2} />
      <TextArea {...args} label="Invalid" minRows={2} isInvalid errorMessage="Tell us what is wrong with the machine." />
      <TextArea {...args} label="Disabled" minRows={2} isDisabled defaultValue="Nothing to add." />
      <TextArea {...args} label="Read only" minRows={2} isReadOnly defaultValue="Nothing to add." />
    </Stack>
  ),
};

/** Journey: typing past the limit is allowed, said aloud, and refused only on leaving. */
export const OverTheLimit: Story = {
  tags: ['!autodocs'],
  args: { characterLimit: 20 },
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const field = canvas.getByRole('textbox', { name: 'Notes for the engineer' });
    await expect(field).toHaveAccessibleDescription(/Up to 20 characters/);
    await userEvent.tab();
    const start = field.getBoundingClientRect().height;
    await userEvent.keyboard('Ring the bell by the door');
    await expect(canvas.getByText('5 over')).toBeVisible();
    await waitFor(() => expect(canvas.getByRole('status')).toHaveTextContent('5 characters too many'), { timeout: 2500 });
    await userEvent.tab();
    await expect(field).toBeInvalid();
    await expect(field).toHaveAccessibleDescription(/Shorten this by 5 characters/);
    await userEvent.tab({ shift: true });
    await userEvent.keyboard('{Backspace}{Backspace}{Backspace}{Backspace}{Backspace}');
    await userEvent.tab();
    await expect(field).toBeValid();
    await userEvent.type(field, '{Enter}{Enter}{Enter}{Enter}');
    await expect(field.getBoundingClientRect().height).toBeGreaterThan(start);
  },
};
