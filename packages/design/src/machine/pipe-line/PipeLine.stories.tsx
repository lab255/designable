import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { Stack } from '../../react/layout/Layout';
import { PipeLine } from './PipeLine';

const meta = {
  title: 'Machine/PipeLine',
  component: PipeLine,
  args: { label: 'Feed', flow: 'forward' },
  decorators: [(Story) => <div style={{ inlineSize: 'min(17rem, 100%)', minInlineSize: 0 }}><Story /></div>],
} satisfies Meta<typeof PipeLine>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Circuit: Story = {
  render: () => <Stack gap="group">
    <PipeLine label="Feed" flow="forward" />
    <PipeLine label="Return" flow="reverse" />
    <PipeLine label="Bypass" flow="stopped" />
    <PipeLine label="Drain" flow="unknown" />
    <PipeLine label="Outlet" orientation="vertical" flow="forward" />
  </Stack>,
};

export const Semantics: Story = {
  tags: ['!autodocs'],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.querySelector<HTMLElement>('.sb-cell') ?? canvasElement);
    await expect(canvas.getByRole('img', { name: 'Feed, forward' })).toBeVisible();
  },
};
