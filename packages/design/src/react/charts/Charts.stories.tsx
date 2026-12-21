'use client';
import { ChartGrid, BarChart, LineChart, DonutChart, AreaChart, Stack } from '../index';
import { stats } from '../patterns/Workspace';
import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
export default { title: 'Components/Charts' };
const trends = { ...stats, series: [...stats.series, { name: 'Returns', values: [4, 8, 7, 2, 6] }] };
export const Default = { render: () => <BarChart {...stats} /> };
export const Grouped = { render: () => <BarChart {...trends} title="How many parcels came back?" /> };
export const Trends = { render: () => <LineChart {...trends} /> };
export const Area = { render: () => <AreaChart {...trends} /> };
const ShareChart = () => (
  <DonutChart
    title="Where do parcels leave from?"
    labels={['North Pier', 'East Depot', 'Market Street']}
    values={[58, 34, 12]}
  />
);
export const Share: StoryObj = {
  render: ShareChart,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    // The reading opens over the ring, from the slice and from its row in the key.
    const ring = canvasElement.querySelector('.able-Chart-ring')!.getBoundingClientRect();
    const over = (tip: Element) => {
      const box = tip.getBoundingClientRect();
      return box.left < ring.right && box.right > ring.left && box.top < ring.bottom && box.bottom > ring.top;
    };
    await userEvent.hover(canvasElement.querySelectorAll('.able-Chart-slice')[1]!);
    let tip = await within(document.body).findByRole('tooltip');
    await expect(tip).toHaveTextContent('East Depot');
    await expect(over(tip)).toBe(true);
    await userEvent.unhover(canvasElement.querySelectorAll('.able-Chart-slice')[1]!);
    await userEvent.tab();
    await expect(within(canvasElement).getByRole('button', { name: /North Pier/ })).toHaveFocus();
    tip = await within(document.body).findByRole('tooltip');
    await expect(tip).toHaveTextContent('North Pier');
    await expect(over(tip)).toBe(true);
  },
};
export const Gallery = {
  render: () => (
    <Stack gap="xl" style={{ inlineSize: '100%' }}>
      <Default.render />
      <Trends.render />
      <Area.render />
      <ShareChart />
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
/**
 * Every panel's plot has one box: the same start and end on the shared axis, and in a row the same
 * top and bottom. Measured, not assumed, to half a CSS pixel.
 */
async function expectAligned(canvas: HTMLElement) {
  const plots = [...canvas.querySelectorAll<HTMLElement>('.able-ChartGrid .able-Chart-plot')];
  await expect(plots.length).toBeGreaterThan(1);
  const boxes = plots.map((plot) => {
    const box = plot.getBoundingClientRect();
    const figure = plot.closest('figure')!.getBoundingClientRect();
    return { start: box.left - figure.left, end: figure.right - box.right, top: box.top, bottom: box.bottom, row: figure.top };
  });
  const close = (a: number, b: number) => Math.abs(a - b) <= 0.5;
  for (const box of boxes) {
    await expect(close(box.start, boxes[0]!.start) && close(box.end, boxes[0]!.end)).toBe(true);
    const beside = boxes.filter((other) => close(other.row, box.row));
    for (const other of beside) await expect(close(other.top, box.top) && close(other.bottom, box.bottom)).toBe(true);
  }
}
/** Arrow keys in one panel mark the same category in every panel. */
async function expectLinked(canvas: HTMLElement, label: string) {
  const marked = [...canvas.querySelectorAll('.able-Chart-axis > [data-linked]')];
  await expect(marked.length).toBe(canvas.querySelectorAll('.able-ChartGrid .able-Chart-plot').length);
  for (const cell of marked) await expect(cell.textContent?.startsWith(label)).toBe(true);
}
export const SharedAxes: StoryObj = {
  render: () => <ChartGrid {...depots} align="axes" />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    await expectAligned(canvasElement);
  },
};
export const StickyKey: StoryObj = {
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
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    await expectAligned(canvasElement);
  },
};
export const Compare: StoryObj = {
  ...SharedAxes,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    await expectAligned(canvasElement);
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}{ArrowDown}');
    await expect(within(canvasElement).getByRole('button', { name: 'Tue, Delivered, 69' })).toHaveFocus();
    const tip = await within(document.body).findByRole('tooltip');
    await expect(tip).toHaveTextContent('78');
    await expect(tip.querySelector('[data-current]')).toHaveTextContent('Delivered');
    await expectLinked(canvasElement, 'Tue');
  },
};
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/**
 * Three measures stacked on one time axis, each on its own scale: a month's readings line up down
 * the page, and pointing at a month in one panel marks it in all three.
 */
export const Stacked: StoryObj = {
  render: () => (
    <ChartGrid
      direction="column"
      align="sticky"
      kind="line"
      labels={months}
      seriesNames={['North Pier', 'River Gate']}
      formatValue={(v) => v.toLocaleString('en-GB')}
      charts={[
        {
          title: 'Parcels handled',
          values: [
            [12480, 11920, 13310, 13870, 14260, 15020, 15880, 15410, 14730, 15960, 18240, 21470],
            [3120, 2980, 3260, 3410, 3390, 3570, 3720, 3680, 3540, 3810, 4460, 5230],
          ],
        },
        {
          title: 'Late deliveries',
          values: [
            [310, 280, 295, 330, 352, 389, 412, 398, 360, 401, 655, 932],
            [64, 58, 61, 70, 66, 74, 81, 77, 72, 80, 139, 211],
          ],
        },
        {
          title: 'Average dispatch time, minutes',
          values: [
            [18, 17, 19, 18, 20, 21, 22, 21, 19, 20, 26, 31],
            [31, 30, 32, 33, 32, 34, 35, 34, 33, 35, 41, 47],
          ],
        },
      ]}
    />
  ),
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    await expectAligned(canvasElement);
    await userEvent.tab();
    await userEvent.tab();
    // On a narrow screen the next point scrolls into view first and takes focus a frame later.
    const c = within(canvasElement);
    await userEvent.keyboard('{End}');
    await waitFor(() => expect(c.getAllByRole('button', { name: 'Dec, River Gate, 5,230' })[0]).toHaveFocus());
    await userEvent.keyboard('{ArrowUp}');
    await waitFor(() => expect(c.getAllByRole('button', { name: 'Dec, North Pier, 21,470' })[0]).toHaveFocus());
    await expectLinked(canvasElement, 'Dec');
    // Escape dismisses the reading and leaves focus on the point.
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(within(document.body).queryByRole('tooltip')).toBeNull());
    await expect(c.getAllByRole('button', { name: 'Dec, North Pier, 21,470' })[0]).toHaveFocus();
  },
};

export const ReferenceLine: StoryObj<{ frame: number }> = {
  args: { frame: 1 },
  parameters: { layoutShift: { agentStates: [0, 1, 2, 0] } },
  render: ({ frame }) => <LineChart {...stats} overlay={({ line }) => frame ? line(frame === 1 ? 24 : 1000, 'Target') : null} />,
};
