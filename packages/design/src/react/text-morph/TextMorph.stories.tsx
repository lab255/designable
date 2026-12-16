import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Button } from '../button/Button';
import { Icon } from '../icon/Icon';
import { Inline, Stack } from '../layout/Layout';
import { Text } from '../text/Text';
import { TextMorph } from './TextMorph';

const meta = {
  title: 'Components/TextMorph',
  component: TextMorph,
  args: { children: 'Copy', reserve: ['Copied'] },
} satisfies Meta<typeof TextMorph>;

export default meta;
type Story = StoryObj<typeof meta>;

const steps = ['Verify', 'Verifying…', 'Verified'];

function Cycle() {
  const [step, setStep] = useState(0);
  return (
    <Stack gap="md">
      <Text role="title3">
        <TextMorph reserve={steps}>{steps[step]!}</TextMorph>
      </Text>
      <Inline gap="xs">
        <Button size="small" onPress={() => setStep((step + 1) % steps.length)}>Next word</Button>
      </Inline>
    </Stack>
  );
}

/** "Verify" becomes "Verifying…" and then "Verified". "Verif" never moves; only the end of the word changes. */
export const Default: Story = { render: () => <Cycle /> };

function CopyRow() {
  const [copied, setCopied] = useState(false);
  return (
    <Inline gap="sm">
      <Text role="body" mono>INV-20931</Text>
      <Button
        size="small"
        variant="ghost"
        iconStart={<Icon name={copied ? 'check' : 'copy'} />}
        onPress={() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        }}
      >
        <TextMorph reserve={['Copied']}>{copied ? 'Copied' : 'Copy'}</TextMorph>
      </Button>
    </Inline>
  );
}

/**
 * In a button of your own: "Cop" stays and "y" becomes "ied". The button is
 * as wide as "Copied" from the start, so the row beside it does not move.
 * A `Button` with state labels does this for you with `labelTransition="morph"`.
 */
export const CopyButton: Story = {
  render: () => <CopyRow />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const button = canvas.getByRole('button', { name: 'Copy' });
    const before = button.getBoundingClientRect();
    await userEvent.click(button);
    // Assistive technology reads the new word once, not the leaving and arriving halves.
    await waitFor(() => expect(button).toHaveAccessibleName('Copied'));
    const after = button.getBoundingClientRect();
    await expect([after.x, after.width]).toEqual([before.x, before.width]);
    await waitFor(() => expect(button).toHaveAccessibleName('Copy'), { timeout: 3000 });
  },
};
