import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Stack } from '../layout/Layout';
import { Heading, Text } from '../text/Text';
import { HelpTip } from './HelpTip';

const meta = {
  title: 'Components/HelpTip',
  component: HelpTip,
  args: {
    label: 'Data retention',
    children: 'Deleted projects stay recoverable for 30 days, then are erased from every backup.',
  },
} satisfies Meta<typeof HelpTip>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Beside a heading: the tip follows the last word and takes the heading's size. */
export const Default: Story = {
  render: (args) => (
    <Heading level={3} role="title3">
      Data retention <HelpTip {...args} />
    </Heading>
  ),
};

/** Beside headings and labels of every size, the tip is one line tall and centred on it. */
export const BesideText: Story = {
  render: (args) => (
    <Stack gap="md">
      <Heading level={3} role="title2">
        Data retention <HelpTip {...args} />
      </Heading>
      <Text role="headline">
        Two-step sign-in <HelpTip label="Two-step sign-in">A code from your authenticator app, as well as your password, every time you sign in on a new device.</HelpTip>
      </Text>
      <Text role="footnote">
        Seats in use: 14 of 20 <HelpTip label="Seats">Everyone invited counts, including people who have not accepted yet.</HelpTip>
      </Text>
    </Stack>
  ),
};

/** In running text it sits in the line like a word, without changing the line's height. */
export const InRunningText: Story = {
  render: () => (
    <Text as="p" style={{ inlineSize: '100%', maxInlineSize: '34rem' }}>
      Invoices go to the billing contact on the first of each month. You can add a purchase order
      number <HelpTip label="Purchase order number">Printed on every invoice under the address. Ask your finance team if you are not sure which one to use.</HelpTip>{' '}
      and it will be printed on every invoice until you change it. Past invoices are not reissued.
    </Text>
  ),
};

/** Long help wraps at a comfortable measure. More than three lines belongs in the layout or on a help page. */
export const LongText: Story = {
  args: {
    label: 'Retention period',
    children:
      'Audit events are kept for seven years to meet financial record-keeping rules. Exports you download are not covered: once a file leaves the workspace, its retention is up to you and your organisation’s policy.',
  },
  render: (args) => (
    <Text role="headline">
      Retention period <HelpTip {...args} />
    </Text>
  ),
};

/** Open, for inspecting the bubble in one kit. */
export const Open: Story = {
  ...Default,
  tags: ['!autodocs'],
  parameters: { layout: 'fullscreen' },
  decorators: [(Story) => <div style={{ display: 'grid', placeItems: 'center', minBlockSize: '100dvh' }}><Story /></div>],
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'About Data retention' }));
  },
};

/**
 * Journey: Tab shows the help like a tooltip; Escape hides it and keeps focus;
 * Enter pins it so it stays open after the pointer leaves; Tab away closes it.
 */
export const Keyboard: Story = {
  ...Default,
  tags: ['!autodocs'],
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const body = within(document.body);
    const button = within(canvasElement).getByRole('button', { name: 'About Data retention' });
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await body.findByRole('tooltip');
    await expect(button).toHaveAccessibleDescription(/recoverable for 30 days/);

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(body.queryByRole('tooltip')).toBeNull());
    await expect(button).toHaveFocus();

    await userEvent.keyboard('{Enter}');
    await body.findByRole('tooltip');
    await userEvent.unhover(button);
    await new Promise((resolve) => setTimeout(resolve, 600));
    await expect(body.getByRole('tooltip')).toBeVisible();

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(body.queryByRole('tooltip')).toBeNull());
    await expect(button).toHaveFocus();

    await userEvent.keyboard('{Enter}');
    await body.findByRole('tooltip');
    await userEvent.tab();
    await waitFor(() => expect(body.queryByRole('tooltip')).toBeNull());
  },
};

/** Journey: on a touch screen, where tooltips never show, a tap opens the help and a second tap or a tap elsewhere closes it. */
export const Touch: Story = {
  ...Default,
  tags: ['!autodocs'],
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const body = within(document.body);
    const button = within(canvasElement).getByRole('button', { name: 'About Data retention' });
    await userEvent.pointer({ keys: '[TouchA]', target: button });
    await body.findByRole('tooltip');
    await userEvent.pointer({ keys: '[TouchA]', target: button });
    await waitFor(() => expect(body.queryByRole('tooltip')).toBeNull());

    await userEvent.click(button);
    await body.findByRole('tooltip');
    await userEvent.pointer({ keys: '[TouchA]', target: canvasElement });
    await waitFor(() => expect(body.queryByRole('tooltip')).toBeNull());
  },
};
