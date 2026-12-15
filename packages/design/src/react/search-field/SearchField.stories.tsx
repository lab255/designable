import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { Stack } from '../layout/Layout';
import { SearchField } from './SearchField';

const meta = {
  title: 'Components/SearchField',
  component: SearchField,
  args: { 'aria-label': 'Search orders', placeholder: 'Search orders', onSubmit: fn(), onClear: fn() },
  argTypes: { size: { control: 'inline-radio', options: ['small', 'regular', 'large'] } },
  decorators: [(Story) => <div style={{ inlineSize: 'min(20rem, 88vw)' }}><Story /></div>],
} satisfies Meta<typeof SearchField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Once there is a query, a clear button appears. */
export const WithQuery: Story = { args: { defaultValue: 'bracket M8' } };

export const Labelled: Story = {
  args: { 'aria-label': undefined, label: 'Find a part', placeholder: 'Name or part number', description: 'Searches the current site only.' },
};

export const Sizes: Story = {
  render: (args) => (
    <Stack gap="control">
      <SearchField {...args} size="small" defaultValue="bracket" />
      <SearchField {...args} size="regular" defaultValue="bracket" />
      <SearchField {...args} size="large" defaultValue="bracket" />
    </Stack>
  ),
};

export const States: Story = {
  render: (args) => (
    <Stack gap="control">
      <SearchField {...args} aria-label={undefined} label="Disabled" isDisabled defaultValue="bracket M8" />
      <SearchField {...args} aria-label={undefined} label="Read only" isReadOnly defaultValue="bracket M8" />
    </Stack>
  ),
};

/** Keyboard focus rings the field, icon and clear button included. */
export const Focus: Story = {
  args: { defaultValue: 'bracket M8' },
  play: async ({ canvasElement }) => {
    // Shows the state in every kit at once. The keyboard journeys test the real thing.
    canvasElement.querySelectorAll('.able-Field-control').forEach((el) => el.setAttribute('data-focus-visible', 'true'));
  },
};

/** Journey: type, submit with Enter, clear with Escape; the field keeps focus throughout. */
export const KeyboardSearch: Story = {
  tags: ['!autodocs'],
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByRole('searchbox', { name: 'Search orders' });
    await userEvent.tab();
    await expect(input).toHaveFocus();
    await userEvent.keyboard('bracket');
    await expect(canvas.getByRole('button', { name: 'Clear search', hidden: true })).toBeVisible();
    await userEvent.keyboard('{Enter}');
    await expect(args.onSubmit).toHaveBeenCalledWith('bracket');
    await userEvent.keyboard('{Escape}');
    await expect(input).toHaveValue('');
    await expect(args.onClear).toHaveBeenCalled();
    await expect(input).toHaveFocus();
    await userEvent.keyboard('flange');
  },
};
