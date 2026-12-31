import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Grid, Stack } from '../layout/Layout';
import { IconTile } from '../icon-tile/IconTile';
import { LinkCard } from './LinkCard';

export default { title: 'Components/LinkCard', component: LinkCard } satisfies Meta<typeof LinkCard>;
type Story = StoryObj<typeof LinkCard>;

const Shore = () => (
  <svg viewBox="0 0 320 140">
    <rect width="320" height="140" style={{ fill: 'var(--able-color-fill-track)' }} />
    <path d="M0 140 90 60l60 50 50-70 120 100Z" style={{ fill: 'var(--able-color-chart-3)' }} />
  </svg>
);

export const Default: Story = {
  args: { href: '#north-pier', title: 'North Pier', description: 'Open 6:00 to 22:00', media: <Shore />, style: { inlineSize: 'min(18rem, 100%)' } },
};
export const WordsOnly: Story = { args: { href: '#timetable', title: 'Ferry timetable', description: 'Winter, from 4 November' } };
export const Row: Story = {
  args: { layout: 'row', href: '#bookings', title: 'Bookings', description: '3 rooms today', media: <IconTile icon="calendar" hue={2} size="large" />, style: { inlineSize: 'min(20rem, 100%)' } },
};
export const Directory: Story = {
  render: () => (
    <Stack style={{ inlineSize: '100%' }}>
      <Grid>
        <LinkCard href="#north-pier" title="North Pier" description="Open 6:00 to 22:00" media={<Shore />} />
        <LinkCard href="#east-depot" title="East Depot" description="Open all night" media={<Shore />} />
      </Grid>
    </Stack>
  ),
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    await userEvent.tab();
    const first = canvas.getByRole('link', { name: 'North Pier' });
    await expect(first).toHaveFocus();
    // The middle of the card, away from the title, is the link too.
    const box = first.closest('.able-LinkCard')!.getBoundingClientRect();
    await expect(document.elementFromPoint(box.x + box.width / 2, box.y + 12)).toBe(first);
    await userEvent.tab();
    await expect(canvas.getByRole('link', { name: 'East Depot' })).toHaveFocus();
  },
};
