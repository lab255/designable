'use client';
import { Button, Stack, Grid, StatCard } from '../index';
import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
export default { title: 'Components/StatCard', component: StatCard };
export const Default = {
  render: () => (
    <Stack>
      <Grid minColumnWidth="12rem">
        <StatCard label="Orders" value="148" delta={{ direction: 'up', label: '3% this month', change: 0.03 }} />
        <StatCard label="Dispatch time" value="16" unit="min" delta={{ direction: 'down', label: '4 minutes', change: -0.2 }} />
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

/**
 * The unit follows the value at about a thin space. `unitAlign="baseline"` (the default) sets it on
 * the value's baseline; `top` hangs it from the top of the figures.
 */
export const UnitAlignment: StoryObj = {
  render: () => (
    <Stack style={{ inlineSize: '100%' }}>
      {(['baseline', 'top'] as const).map((unitAlign) => (
        <Grid key={unitAlign} minColumnWidth="11rem">
          <StatCard label="Uptime" value="99.98" unit="%" unitAlign={unitAlign} />
          <StatCard label="Pickup wait" value="14" unit="min" unitAlign={unitAlign} />
          <StatCard label="Parcel weight" value="2.4" unit="kg" unitAlign={unitAlign} />
          <StatCard label="Cold store" value="−18" unit="°C" unitAlign={unitAlign} />
        </Grid>
      ))}
    </Stack>
  ),
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    // Top: the unit's figures start where the value's figures start.
    const top = canvasElement.querySelectorAll('[data-unit-align="top"]');
    await expect(top).toHaveLength(4);
    for (const figure of top) {
      const value = figure.querySelector('.able-StatCard-value')!.getBoundingClientRect();
      const unit = figure.querySelector('.able-StatCard-unit-text')!.getBoundingClientRect();
      // The unit sits higher than on the baseline and stays inside the value's line.
      await expect(unit.top).toBeGreaterThanOrEqual(value.top - 1);
      await expect(unit.bottom).toBeLessThan(value.bottom - 4);
    }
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
/**
 * The colour strengthens with the size of the change and is at full strength from `fullAt` (10 %).
 * A change under half of `fullAt` is drawn as a zig-zag; a larger one as a single bent stroke.
 */
export const TrendStrength: StoryObj = {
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
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    // Under half of `fullAt` (2 %) is slight; 5 %, 10 % and 20 % are strong, in each row.
    await expect(canvasElement.querySelectorAll('.able-StatCard-arrow[data-size="slight"]')).toHaveLength(2);
    await expect(canvasElement.querySelectorAll('.able-StatCard-arrow[data-size="strong"]')).toHaveLength(6);
  },
};
