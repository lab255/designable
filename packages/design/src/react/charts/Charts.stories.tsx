'use client';
import { ChartGrid, BarChart, LineChart, DonutChart, AreaChart, Stack } from '../index';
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
    const tip = await within(document.body).findByRole('tooltip');
    await expect(tip).toHaveTextContent(value);
    await expect(tip).toHaveTextContent('Sales');
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    await expect(c.getByRole('cell', { name: value })).toBeVisible();
  },
};

const depots = {
  labels: ['Mon', 'Tue', 'Wed', 'Thu'],
  seriesNames: ['Collected', 'Delivered'],
  charts: [
    {
      title: 'North Pier',
      values: [
        [61, 78, 65, 91],
        [54, 69, 49, 73],
      ],
    },
    {
      title: 'Market Street collection desk',
      values: [
        [9, 20, 12, 26],
        [5, 14, 8, 17],
      ],
    },
  ],
};
export const SharedAxes = { render: () => <ChartGrid {...depots} align="axes" /> };
export const StickyKey = {
  render: () => (
    <ChartGrid
      {...depots}
      align="sticky"
      kind="bar"
      charts={[
        ...depots.charts,
        {
          title: 'East Depot',
          values: [
            [28, 42, 57, 30],
            [16, 37, 45, 25],
          ],
        },
        {
          title: 'River Gate',
          values: [
            [50, 42, 54, 60],
            [40, 29, 39, 45],
          ],
        },
      ]}
    />
  ),
};
export const Compare: StoryObj = {
  ...SharedAxes,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}{ArrowDown}');
    await expect(within(canvasElement).getByRole('button', { name: 'Tue, Delivered, 69' })).toHaveFocus();
    const tip = await within(document.body).findByRole('tooltip');
    await expect(tip).toHaveTextContent('78');
    await expect(tip.querySelector('[data-current]')).toHaveTextContent('Delivered');
  },
};
