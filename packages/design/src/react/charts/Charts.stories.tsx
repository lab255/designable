'use client';
import { BarChart, LineChart, DonutChart, AreaChart, Stack } from '../index';
import { stats } from '../patterns/Workspace';
import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
export default { title: 'Components/Charts' };
const trends = { ...stats, series: [...stats.series, { name: 'Returns', values: [4, 8, 7, 2, 6] }] };
export const Default = { render: () => <BarChart {...stats} /> };
export const Grouped = { render: () => <BarChart {...trends} title="How many parcels came back?" /> };
export const Trends = { render: () => <LineChart {...trends} /> };
export const Area = { render: () => <AreaChart {...trends} /> };
export const Share = {
  render: () => (
    <DonutChart
      title="Where do parcels leave from?"
      labels={['North Pier', 'East Depot', 'Market Street']}
      values={[58, 34, 12]}
    />
  ),
};
export const Gallery = {
  render: () => (
    <Stack gap="xl" style={{ inlineSize: '100%' }}>
      <Default.render />
      <Trends.render />
      <Area.render />
      <Share.render />
    </Stack>
  ),
};
export const Keyboard: StoryObj = {
  ...Trends,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}{ArrowDown}');
    await expect(c.getByRole('button', { name: 'Tue, Returns, 8' })).toHaveFocus();
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    await expect(c.getByRole('table', { name: stats.title })).toBeVisible();
  },
};

const euros = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
export const Revenue: StoryObj = {
  render: () => (
    <BarChart
      title="Quarterly revenue"
      labels={['Q1', 'Q2', 'Q3', 'Q4']}
      series={[{ name: 'Sales', values: [262864, 281510, 247682, 322405] }]}
      formatValue={euros.format}
    />
  ),
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    const value = '€262,864';
    const name = 'Q1, Sales, ' + value;
    await expect(c.getByText(value)).toBeVisible();
    await userEvent.tab();
    await userEvent.tab();
    await expect(c.getByRole('button', { name })).toHaveFocus();
    await expect(await within(document.body).findByRole('tooltip')).toHaveTextContent(name);
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    await expect(c.getByRole('cell', { name: value })).toBeVisible();
  },
};
