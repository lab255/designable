import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { Stack } from '../../react/layout/Layout';
import { Callout } from './Callout';

const meta = {
  title: 'Marketing/Article/Callout',
  component: Callout,
  args: { children: 'Two homes need the Together plan. Only one of you pays for it.' },
  decorators: [(Story) => <div style={{ inlineSize: 'min(100%, 34rem)' }}><Story /></div>],
} satisfies Meta<typeof Callout>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** The three kinds, with and without a title. */
export const Tones: Story = {
  render: () => (
    <Stack gap="lg">
      <Callout>Two homes need the Together plan. Only one of you pays for it.</Callout>
      <Callout tone="tip" title="Trace every run">A trace costs nothing and answers most questions.</Callout>
      <Callout tone="warning" title="The motor will turn">Keep the shaft clear until the last step.</Callout>
    </Stack>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByRole('note', { name: 'Warning' })[0]).toHaveTextContent('The motor will turn');
  },
};
