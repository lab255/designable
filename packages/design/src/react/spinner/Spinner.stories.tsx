'use client';

import { StableLabel } from '../layout/StableLabel';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { useMemo, useState, type ReactNode } from 'react';
import { createKit, type SpinnerStyle } from '../../kit/kit';
import { Button } from '../button/Button';
import { Icon } from '../icon/Icon';
import { Stack, Inline } from '../layout/Layout';
import { Spinner } from '../overlays';
import { DesignProvider, useKit, useScheme } from '../provider/DesignProvider';
import { Text } from '../text/Text';

export default { title: 'Components/Spinner', component: Spinner } satisfies Meta<typeof Spinner>;
type Story = StoryObj<typeof Spinner>;

function WorkflowExample({ busy = true }) {
  const [updated, setUpdated] = useState(busy);
  return (
    <Stack align="start">
      <Inline style={{ visibility: updated ? undefined : 'hidden' }}><Spinner aria-label="Checking for updates" />Checking for updates…</Inline>
      <Button onPress={() => setUpdated(!updated)}><StableLabel alternate={updated ? 'Check for updates' : 'Cancel check'}>{updated ? 'Cancel check' : 'Check for updates'}</StableLabel></Button>
    </Stack>
  );
}

export const Default: Story = { args: { 'aria-label': 'Loading messages' } };
export const Sizes: Story = {
  render: () => <Inline gap="md"><Spinner /><Spinner size="regular" /><Spinner size="large" /></Inline>,
};

export const Workflow: Story = { render: () => <WorkflowExample /> };

const styles: Array<{ style: SpinnerStyle; note: string }> = [
  { style: 'ring', note: 'An arc turning smoothly. The default.' },
  { style: 'dots', note: 'Eight dots; the brightest steps round one dot at a time.' },
  { style: 'slashes', note: 'Three forward-leaning bars, with emphasis passing from the first to the last.' },
];

/**
 * `variant` chooses the drawing at every size. Ring and slashes move
 * continuously in every kit; dots step, because the drawing is discrete.
 * Under reduced motion each one breathes in place.
 */
export const Variants: Story = {
  render: () => (
    <Stack gap="lg">
      {styles.map(({ style, note }) => (
        <Stack key={style} gap="xs">
          <Text role="footnote" tone="secondary"><strong>{style}</strong>: {note}</Text>
          <Inline gap="md">
            <Spinner variant={style} aria-label="Loading messages" />
            <Spinner variant={style} size="regular" aria-label="Syncing calendar" />
            <Spinner variant={style} size="large" aria-label="Preparing export" />
          </Inline>
        </Stack>
      ))}
    </Stack>
  ),
};

/** The current kit with its `spinner` parameter set. */
function SpinnerKit({ spinner, children }: { spinner: SpinnerStyle; children: ReactNode }) {
  const kit = useKit();
  const scheme = useScheme();
  const changed = useMemo(() => createKit({ language: kit.language, purpose: kit.purpose, spinner }), [kit.language, kit.purpose, spinner]);
  return <DesignProvider kit={changed} scheme={scheme}>{children}</DesignProvider>;
}

/**
 * `createKit({ spinner: 'slashes' })` makes slashes the default for every
 * spinner under the kit, including a button that is waiting. A component's
 * own `variant` or `spinnerVariant` still wins: the last spinner asks for a ring.
 */
export const KitDefault: Story = {
  render: () => (
    <SpinnerKit spinner="slashes">
      <Stack gap="md" align="start">
        <Inline gap="sm"><Spinner aria-label="Checking for updates" />Checking for updates…</Inline>
        <Button variant="solid" state="pending" iconStart={<Icon name="upload" />}>Publish</Button>
        <Inline gap="sm"><Spinner variant="ring" aria-label="Uploading photos" />Uploading photos…</Inline>
      </Stack>
    </SpinnerKit>
  ),
};

export const Keyboard: Story = {
  render: () => <WorkflowExample busy={false} />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    await userEvent.tab();
    const button = canvas.getByRole('button', { name: 'Check for updates' });
    await expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(canvas.getByRole('progressbar', { name: 'Checking for updates' })).not.toHaveAttribute('aria-valuenow');
    await expect(button).toHaveFocus();
  },
};
