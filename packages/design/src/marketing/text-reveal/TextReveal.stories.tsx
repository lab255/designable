import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { Stack } from '../../react/layout/Layout';
import { Heading } from '../../react/text/Text';
import { Spacer } from '../__fixtures__/brands';
import { TextReveal } from './TextReveal';

const meta = {
  title: 'Marketing/Motion/TextReveal',
  component: TextReveal,
  args: { children: ['Motion control,', 'to the microsecond.'], when: 'load' },
} satisfies Meta<typeof TextReveal>;

export default meta;
type Story = StoryObj<typeof meta>;

/** An array sets the line breaks. With `when="load"` it plays as the page first paints, from CSS alone. */
export const Lines: Story = {
  render: (args) => (
    <Heading level={1} role="display2" align="center"><TextReveal {...args} /></Heading>
  ),
  play: async ({ canvasElement }) => {
    // One heading, read as one sentence: the split copy is hidden from assistive technology.
    const heading = within(canvasElement).getByRole('heading', { level: 1 });
    await expect(heading).toHaveAccessibleName('Motion control, to the microsecond.');
  },
};

/** A plain string is split where the browser wraps it, and re-measured when the width changes. */
export const MeasuredOnScroll: Story = {
  parameters: { layout: 'fullscreen' },
  args: { when: 'visible', children: 'Every weekend, every pickup, every dentist appointment. One calendar the whole family actually looks at.' },
  render: (args) => (
    <Stack gap="none" style={{ padding: 'var(--able-space-gutter)' }}>
      <Spacer size="100vh">Scroll down. The lines are found by measuring where the text wraps.</Spacer>
      <Heading level={2} role="display3" style={{ maxInlineSize: '18ch', marginInline: 'auto' }}><TextReveal {...args} /></Heading>
      <Spacer size="70vh" />
    </Stack>
  ),
};
