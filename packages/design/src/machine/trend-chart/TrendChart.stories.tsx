import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { TrendChart } from './TrendChart';

const samples = Array.from({ length: 48 }, (_, i) =>
  [36000000 + i * 10000, 58 + 4 * Math.sin(i / 4) + 2 * Math.cos(i) + i / 8] as const);

const meta = {
  title: 'Machine/TrendChart',
  component: TrendChart,
  args: { label: 'Return temperature', samples, unit: '°C', limits: [54, 68], precision: 1 },
  decorators: [(Story) => <div style={{ inlineSize: 'min(34rem, 100%)', minInlineSize: 0 }}><Story /></div>],
} satisfies Meta<typeof TrendChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Empty: Story = { args: { samples: [] } };
export const Missing: Story = { args: { samples: [...samples, [36480000, null]] } };
export const Excursion: Story = { args: { limits: [51, 58] } };

export const HeatingCycle: Story = {
  args: {
    overlay: ({ x }) => <span role="img" aria-label="Heater on from 10:01 to 10:04 UTC" style={{
      position: 'absolute', insetBlock: 0, insetInlineStart: x(36060000) * 100 + '%',
      insetInlineEnd: (1 - x(36240000)) * 100 + '%', pointerEvents: 'none',
      borderInline: 'var(--able-stroke-strong) dashed var(--able-color-label)',
    }}><span className="able-MachineNote" style={{ background: 'var(--able-color-window-background)' }}>Heater on</span></span>,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.querySelector<HTMLElement>('.sb-cell') ?? canvasElement);
    const band = canvas.getByRole('img', { name: /Heater on/ });
    await expect(band).toBeVisible();
    const plot = band.parentElement!.getBoundingClientRect();
    await expect(Math.abs(band.getBoundingClientRect().left - plot.left - plot.width * 6 / 47)).toBeLessThan(1);
    await expect(Math.abs(band.getBoundingClientRect().width - plot.width * 18 / 47)).toBeLessThan(1);
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: /Samples/ })).toHaveFocus();
  },
};

export const Keyboard: Story = {
  tags: ['!autodocs'],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.querySelector<HTMLElement>('.sb-cell') ?? canvasElement);
    const button = canvas.getByRole('button', { name: /Samples/ });
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await userEvent.keyboard(' ');
    await expect(canvas.getByRole('table', { name: /Return temperature/ })).toBeVisible();
    await userEvent.keyboard('{Enter}');
    await expect(button).toHaveAttribute('aria-expanded', 'false');
  },
};

export const ReferenceLine: Story = {
  args: { overlay: ({ line }) => line(62.5, 'Proposed setpoint') },
};
