import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { Stack } from '../../react/layout/Layout';
import { EquipmentTile } from './EquipmentTile';

const meta = {
  title: 'Machine/EquipmentTile',
  component: EquipmentTile,
  args: { kind: 'pump', tag: 'P-301', label: 'Coolant pump', state: 'running', mode: 'auto' },
  decorators: [(Story) => <div style={{ inlineSize: 'min(18rem, 100%)', minInlineSize: 0 }}><Story /></div>],
} satisfies Meta<typeof EquipmentTile>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Circuit: Story = {
  render: args => <Stack gap="md">
    <EquipmentTile {...args} />
    <EquipmentTile kind="valve" tag="V-302" label="Return valve" state="interlocked" mode="manual" />
    <EquipmentTile kind="motor" tag="M-303" label="Mixing drive" state="fault" mode="auto" />
    <EquipmentTile kind="heater" tag="H-304" label="Preheater" state="stopped" mode="off" />
  </Stack>,
};

export const Semantics: Story = {
  tags: ['!autodocs'],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.querySelector<HTMLElement>('.sb-cell') ?? canvasElement);
    await expect(canvas.getByRole('group', { name: 'P-301 Coolant pump' })).toHaveTextContent('Running');
    await expect(canvas.getByRole('img', { name: 'Pump' })).toBeVisible();
  },
};
