import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { RadarChart } from './RadarChart';

export default { title: 'Components/RadarChart', component: RadarChart } satisfies Meta<typeof RadarChart>;
type Story = StoryObj<typeof RadarChart>;

const labels = ['On time', 'Undamaged', 'Answered in a day', 'Paid on time', 'Repeat orders', 'Full loads'];
const now = { name: 'North Pier', values: [0.92, 0.98, 0.61, 0.8, 0.45, 0.7] };

export const Default: Story = { args: { title: 'How is North Pier doing?', labels, series: [now] } };
export const TwoDepots: Story = {
  args: { title: 'North Pier and East Depot', labels, series: [now, { name: 'East Depot', values: [0.7, 0.9, 0.85, 0.55, 0.6, 0.4] }] },
};
/** No line goes to a direction without a reading, so a gap never looks like a low value. */
export const Gaps: Story = {
  args: { title: 'Market Street, first month', labels, series: [{ name: 'Market Street', values: [0.8, 0.9, null, 0.6, null, 0.7] }] },
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const items = within(canvasElement).getAllByRole('listitem');
    await expect(items).toHaveLength(6);
    await expect(items[2]).toHaveTextContent('Answered in a day');
    await expect(items[2]).toHaveTextContent('No reading');
    await expect(canvasElement.querySelector('.able-RadarChart-area')).toBeNull();
  },
};
/** Two readings make no shape: the list stands alone. */
export const TooFew: Story = {
  args: { title: 'Harbour Road, first week', labels, series: [{ name: 'Harbour Road', values: [0.8, 0.9, null, null, null, null] }] },
};
export const CustomScale: Story = {
  args: { title: 'Visitor ratings', labels: ['Rooms', 'Food', 'Staff', 'Quiet'], max: 5, formatValue: (v) => v + ' of 5', series: [{ name: 'Rating', values: [4, 3, 5, 2] }] },
};
