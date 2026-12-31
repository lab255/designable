import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Inline, Stack } from '../layout/Layout';
import { LinkCard } from '../link-card/LinkCard';
import { IconTile } from './IconTile';

export default { title: 'Components/IconTile', component: IconTile } satisfies Meta<typeof IconTile>;
type Story = StoryObj<typeof IconTile>;

const departments = [
  ['building', 'Offices'],
  ['calendar', 'Bookings'],
  ['chart', 'Reports'],
  ['bolt', 'Energy'],
  ['bookmark', 'Library'],
  ['attach', 'Records'],
] as const;

export const Default: Story = { args: { icon: 'calendar', hue: 1 } };
export const Neutral: Story = { args: { icon: 'calendar' } };
export const Hues: Story = {
  render: () => (
    <Inline>
      {departments.map(([icon, name], i) => (
        <IconTile key={name} icon={icon} label={name} hue={(i + 1) as 1 | 2 | 3 | 4 | 5 | 6} />
      ))}
    </Inline>
  ),
};
export const Sizes: Story = {
  render: () => (
    <Inline>
      <IconTile size="small" icon="calendar" hue={2} />
      <IconTile icon="calendar" hue={2} />
      <IconTile size="large" icon="calendar" hue={2} />
    </Inline>
  ),
};
/** Your own picture draws in `currentColor`. */
export const Picture: Story = {
  render: () => (
    <IconTile hue={3} label="North Pier">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M3 19 10 7l4 7 2-3 5 8Z" />
      </svg>
    </IconTile>
  ),
};
/** Beside words the tile is silent: the link is announced by its words alone. */
export const Directory: Story = {
  render: () => (
    <Stack>
      {departments.map(([icon, name], i) => (
        <LinkCard key={name} layout="row" href={'#' + name.toLowerCase()} title={name}
          media={<IconTile icon={icon} hue={(i + 1) as 1 | 2 | 3 | 4 | 5 | 6} />} />
      ))}
    </Stack>
  ),
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    await userEvent.tab();
    await expect(canvas.getByRole('link', { name: 'Offices' })).toHaveFocus();
    await expect(canvas.queryAllByRole('img')).toHaveLength(0);
  },
};
