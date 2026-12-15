import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { EventLog } from './EventLog';

const events = Array.from({ length: 2000 }, (_, i) => ({
  id: String(i),
  priority: i === 10 ? 'high' as const : i === 2 ? 'medium' as const : undefined,
  source: i === 10 ? 'PT-204' : i % 2 ? 'P-301' : 'TT-202',
  time: new Date(52000000 - i * 3000).toISOString().slice(11, 19),
  message: i === 10 ? 'Pressure alarm acknowledged' : i === 2 ? 'Temperature rising' : i % 2 ? 'Coolant cycle complete' : 'Temperature stable',
}));

const meta = {
  title: 'Machine/EventLog',
  component: EventLog,
  args: { events },
  decorators: [(Story) => <div style={{ inlineSize: 'min(43rem, 100%)', minInlineSize: 0 }}><Story /></div>],
} satisfies Meta<typeof EventLog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Empty: Story = { args: { events: [] } };

export const Keyboard: Story = {
  tags: ['!autodocs'],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.querySelector<HTMLElement>('.sb-cell') ?? canvasElement);
    const search = canvas.getByRole('searchbox', { name: /Filter/ });
    await userEvent.tab();
    await expect(search).toHaveFocus();
    await userEvent.keyboard('PT-204');
    await expect(canvas.getByRole('status')).toHaveTextContent('1 of 2000');
    await userEvent.tab();
    await expect(await canvas.findByRole('row')).toHaveFocus();
  },
};
