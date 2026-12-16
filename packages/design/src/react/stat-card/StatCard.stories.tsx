'use client';
import { Button, Stack, Grid, StatCard } from '../index';
import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
export default { title: 'Components/StatCard', component: StatCard };
export const Default = {
  render: () => (
    <Stack>
      <Grid minColumnWidth="12rem">
        <StatCard label="Orders" value="148" delta={{ direction: 'up', label: '8% this month' }} />
        <StatCard label="Dispatch time" value="16" unit="min" delta={{ direction: 'down', label: '4 minutes' }} />
        <StatCard label="Returns" value="2" unit="%" delta={{ direction: 'steady', label: 'since April' }} />
      </Grid>
      <Button>View orders</Button>
    </Stack>
  ),
};

export const Keyboard: StoryObj = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    await userEvent.tab();
    await expect(within(canvasElement).getByRole('button', { name: 'View orders' })).toHaveFocus();
  },
};

/** Colour says whether a change is good; the arrow and the word still say which way it went. */
export const TrendTones: StoryObj = {
  render: () => (
    <Grid minColumnWidth="12rem">
      <StatCard label="Orders" value="148" trendTone="icon" delta={{ direction: 'up', label: '+8% this month', change: 0.08 }} />
      <StatCard
        label="Dispatch time"
        value="16"
        unit="min"
        trendTone="value"
        goodDirection="down"
        delta={{ direction: 'down', label: '−20% this week', change: -0.2 }}
      />
      <StatCard
        label="Returns"
        value="2.4"
        unit="%"
        trendTone="row"
        goodDirection="down"
        delta={{ direction: 'up', label: '+12% since April', change: 0.12 }}
      />
      <StatCard label="Repeat customers" value="61" unit="%" trendTone="row" delta={{ direction: 'steady', label: 'since April' }} />
    </Grid>
  ),
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    // Two changes are good and one bad; the steady card makes no judgement.
    await expect(c.getAllByText(/better/)).toHaveLength(2);
    await expect(c.getAllByText(/worse/)).toHaveLength(1);
  },
};
/** The colour strengthens with the size of the change and is at full strength from `fullAt` (10 %). */
export const TrendStrength = {
  render: () => (
    <Stack style={{ inlineSize: '100%' }}>
      <Grid minColumnWidth="13rem">
        {[0.02, 0.05, 0.1, 0.2].map((change) => (
          <StatCard
            key={change}
            label="Weekly revenue"
            value={'€' + Math.round(84000 * (1 + change)).toLocaleString('en-IE')}
            trendTone="row"
            delta={{ direction: 'up', label: '+' + change * 100 + '% on last week', change }}
          />
        ))}
      </Grid>
      <Grid minColumnWidth="13rem">
        {[0.02, 0.05, 0.1, 0.2].map((change) => (
          <StatCard
            key={change}
            label="Weekly revenue"
            value={'€' + Math.round(84000 * (1 - change)).toLocaleString('en-IE')}
            trendTone="value"
            delta={{ direction: 'down', label: '−' + change * 100 + '% on last week', change: -change }}
          />
        ))}
      </Grid>
    </Stack>
  ),
};
