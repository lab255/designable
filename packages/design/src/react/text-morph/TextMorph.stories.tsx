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

const steps = ['Verify', 'Verifying…', 'Verified', 'Not verified'];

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

/** Samples the morph every frame for a while: the box's size, where the text sits on the block axis, and how far it is from centred. */
async function sample(root: HTMLElement, frames: number) {
  const text = root.querySelector('.able-TextMorph-line')!;
  const seen = { widths: new Set<number>(), heights: new Set<number>(), tops: new Map<string, Set<number>>() };
  for (let i = 0; i < frames; i += 1) {
    await new Promise((resolve) => requestAnimationFrame(resolve));
    const box = root.getBoundingClientRect();
    seen.widths.add(Math.round(box.width * 100) / 100);
    seen.heights.add(Math.round(box.height * 100) / 100);
    // An inline box's top is its baseline less the font's ascent: if each part's top holds, its baseline holds.
    for (const part of [text, ...text.querySelectorAll('span')]) {
      const kind = part === text ? 'line' : part.className;
      const tops = seen.tops.get(kind) ?? new Set<number>();
      tops.add(Math.round((part.getBoundingClientRect().top - box.top) * 100) / 100);
      seen.tops.set(kind, tops);
    }
  }
  return seen;
}

const centred = (root: HTMLElement) => {
  const box = root.getBoundingClientRect();
  const line = root.querySelector('.able-TextMorph-line')!.getBoundingClientRect();
  return Math.abs(line.left + line.width / 2 - (box.left + box.width / 2));
};

/**
 * "Verify" becomes "Verifying…", "Verified" and then "Not verified". The
 * box is as wide as the widest throughout and the words are always centred
 * in it: on a change, the run the two texts share ("Verif", then "erified")
 * slides sideways to its new centred place while the text on either side of
 * it cross-fades. Nothing moves up or down.
 */
export const Default: Story = {
  render: () => <Cycle />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const root = canvasElement.querySelector<HTMLElement>('.able-TextMorph')!;
    const next = within(canvasElement).getByRole('button', { name: 'Next word' });
    await expect(centred(root)).toBeLessThanOrEqual(0.5);
    for (let turn = 0; turn < steps.length; turn += 1) {
      await userEvent.click(next);
      const seen = await sample(root, 30);
      // The outer box never changes size, and the baseline never moves, at any frame of the change.
      await expect(seen.widths.size).toBe(1);
      await expect(seen.heights.size).toBe(1);
      for (const tops of seen.tops.values()) await expect(tops.size).toBe(1);
      // At rest the word is centred, exactly like a plain label.
      await waitFor(() => expect(centred(root)).toBeLessThanOrEqual(0.5));
    }
  },
};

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
 * In a button of your own: "Cop" slides to its new centre and "y" becomes
 * "ied". The button is as wide as "Copied" from the start, so the row beside
 * it does not move, and "Copy" sits in its middle.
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
