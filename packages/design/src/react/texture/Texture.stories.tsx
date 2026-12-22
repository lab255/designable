'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { useId } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { TexturePage } from '../../foundations/__fixtures__/TexturePage';
import type { TextureKind } from '../../kit/kit';
import { Badge } from '../badge/Badge';
import { Button } from '../button/Button';
import { Grid, Inline, Stack } from '../layout/Layout';
import { Link } from '../link/Link';
import { DesignProvider, useKit } from '../provider/DesignProvider';
import { Segment, SegmentedControl } from '../segmented-control/SegmentedControl';
import { Surface } from '../surface/Surface';
import { Heading, Text } from '../text/Text';
import { Texture } from './Texture';

const meta = {
  title: 'Foundations/Texture',
  component: Texture,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof Texture>;
export default meta;
type Story = StoryObj<typeof meta>;

function FieldNotes({ title }: { title: string }) {
  const tides = useId();
  return (
    <Stack gap="md" style={{ padding: 'var(--able-space-lg)' }}>
      <Heading role="title2">{title}</Heading>
      <Text role="lead" tone="secondary">Follow the dunes to the north hide.</Text>
      <Inline gap="lg">
        <Button variant="ghost" tone="neutral">Save walk</Button>
        <Link href={`#${tides}`}>Tide times</Link>
      </Inline>
      <Surface variant="raised" id={tides}>
        <Inline justify="between">
          <Text role="headline">Low tide</Text>
          <Text role="callout" tone="secondary" numeric>08:45</Text>
        </Inline>
      </Surface>
    </Stack>
  );
}

/** The page carries one continuous pattern. Every card stays flat, including the sunken well. */
export const Page: Story = {
  render: () => (
    <TexturePage texture="auto">
      <FieldNotes title="Salt marsh trail" />
      <Stack align="start" gap="lg" style={{ padding: 'var(--able-space-lg)' }}>
        <SegmentedControl aria-label="Route view" defaultValue="map">
          <Segment value="map">Map</Segment>
          <Segment value="list">Steps</Segment>
        </SegmentedControl>
        <Surface variant="sunken">Leave the sandbar two hours before high tide.</Surface>
      </Stack>
    </TexturePage>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const save = canvas.getAllByRole('button', { name: 'Save walk' })[0]!;
    const tides = canvas.getAllByRole('link', { name: 'Tide times' })[0]!;
    for (const control of [save, tides]) {
      await userEvent.tab();
      await expect(control).toHaveFocus();
      await expect(control).toHaveAttribute('data-focus-visible');
      const ring = getComputedStyle(control);
      await expect(ring.outlineStyle).toBe('solid');
      await expect(parseFloat(ring.outlineWidth)).toBeGreaterThan(0);
      await expect(ring.outlineColor).not.toBe('rgba(0, 0, 0, 0)');
    }
    const map = canvas.getAllByRole('radio', { name: 'Map' })[0]!;
    await userEvent.tab();
    await expect(map).toHaveFocus();
    const target = map.closest('.able-Segment-button')!;
    await expect(target).toHaveAttribute('data-focus-visible');
    await expect(getComputedStyle(target).outlineStyle).toBe('solid');
  },
};

function LocalNotes() {
  const kit = useKit();
  return (
    <DesignProvider kit={kit} scheme="inherit">
      <FieldNotes title="Coastal field notes" />
      <DesignProvider kit={kit} scheme="inherit" scope="tokens">
        <Inline gap="sm" style={{ padding: 'var(--able-space-lg)', paddingBlockStart: 0 }}>
          <Badge>4 km loop</Badge>
          <Badge tone="accent">Waymarked</Badge>
        </Inline>
      </DesignProvider>
    </DesignProvider>
  );
}

/** A group ground backs controls through both kinds of unpainted provider. */
export const Local: Story = {
  args: { kind: 'grid', fade: 'top', ground: 'group' },
  render: (args) => (
    <TexturePage texture={{ kind: 'dots', page: false, scale: 'coarse' }}>
      <div style={{ position: 'relative', isolation: 'isolate', backgroundColor: args.ground === 'group'
        ? 'var(--able-color-group-background)' : 'var(--able-color-window-background)' }}>
        <Texture {...args} />
        <LocalNotes />
      </div>
    </TexturePage>
  ),
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const layer = canvasElement.querySelector('.able-Texture');
    if (!layer || getComputedStyle(layer).display === 'none') return;
    const host = layer.parentElement!;
    const ground = getComputedStyle(host).backgroundColor;
    const canvas = within(host);
    const save = canvas.getByRole('button', { name: 'Save walk' });
    await expect(getComputedStyle(save).backgroundColor).toBe(ground);
    for (const text of ['4 km loop', 'Waymarked']) {
      const badge = getComputedStyle(canvas.getByText(text));
      await expect(badge.backgroundColor).toBe(ground);
      await expect(badge.backgroundImage).toContain('linear-gradient');
    }
    const link = canvas.getByRole('link', { name: 'Tide times' });
    const user = userEvent.setup();
    await expect(getComputedStyle(link).backgroundColor).toBe('rgba(0, 0, 0, 0)');
    await user.pointer({ keys: '[MouseLeft>]', target: link });
    await expect(link).toHaveAttribute('data-pressed');
    await expect(getComputedStyle(link).backgroundColor).toBe(ground);
    await expect(getComputedStyle(link).backgroundImage).toContain('linear-gradient');
    await user.pointer({ keys: '[/MouseLeft]', target: host });
    await expect(link).not.toHaveAttribute('data-pressed');
    await expect(getComputedStyle(link).backgroundColor).toBe('rgba(0, 0, 0, 0)');
  },
};

function Patterns({ kind }: { kind: TextureKind }) {
  const scales = kind === 'grain' ? ['regular'] as const : ['fine', 'regular', 'coarse'] as const;
  return (
    <Grid columns={3} style={{ inlineSize: '100%' }}>
      {(['subtle', 'regular', 'strong'] as const).flatMap(intensity => scales.map(scale => (
        <TexturePage key={intensity + scale} texture={{ kind, intensity, scale }}>
          <FieldNotes title={`${kind} · ${intensity}${kind === 'grain' ? '' : ' · ' + scale}`} />
        </TexturePage>
      )))}
    </Grid>
  );
}

export const Dots: Story = { render: () => <Patterns kind="dots" /> };
export const GridLines: Story = { render: () => <Patterns kind="grid" /> };
export const Grain: Story = { render: () => <Patterns kind="grain" /> };
