import type { Meta, StoryObj } from '@storybook/react-vite';
import { recolorKit, type Canvas } from '../kit/kit';
import { Grid, Stack } from '../react/layout/Layout';
import { DesignProvider, useKit } from '../react/provider/DesignProvider';
import { Heading, Text } from '../react/text/Text';
import { buildTokens } from '../tokens/build';
import { coolGrey } from './__fixtures__/TexturePage';

const meta = { title: 'Foundations/Canvas' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const ladder = {
  Window: 'color-window-background',
  Sidebar: 'color-sidebar-background',
  Group: 'color-group-background',
  Control: 'color-control-background',
  Elevated: 'color-elevated-background',
  Overlay: 'surface-overlay',
  Dialog: 'surface-dialog',
};

function Ladder({ title, canvas }: { title: string; canvas?: Canvas }) {
  const kit = recolorKit(useKit(), { canvas });
  return (
    <DesignProvider kit={kit} scheme="inherit" paint>
      <Heading style={{ padding: 'var(--able-space-md)' }}>{title}</Heading>
      {Object.entries(ladder).map(([label, token]) => (
        <Stack key={token} gap="xs" style={{ backgroundColor: `var(--able-${token})`, padding: 'var(--able-space-md)', borderBlockStart: 'var(--able-stroke-hairline) solid var(--able-color-separator)' }}>
          <Text role="headline">{label}</Text>
          <Text role="callout" tone="secondary">North Sea atlas</Text>
          <Text role="footnote" tone={['Elevated', 'Overlay', 'Dialog'].includes(label) ? 'secondary' : 'tertiary'}>Revised 12 May</Text>
        </Stack>
      ))}
    </DesignProvider>
  );
}

function Clamped({ canvas }: { canvas: Canvas }) {
  const kit = recolorKit(useKit(), { canvas });
  return (
    <DesignProvider kit={kit} scheme="inherit" paint style={{ padding: 'var(--able-space-md)' }}>
      {buildTokens(kit).warnings?.map((warning, i) => warning.kind === 'canvas' && 'scheme' in warning && (
        <Stack key={i} gap="xs">
          <Text role="headline">{warning.scheme} · {warning.reason}</Text>
          <Text mono role="footnote">{warning.value} → {warning.used}</Text>
        </Stack>
      ))}
    </DesignProvider>
  );
}

/** Switch schemes to see the matching window, then compare requested and fitted colours below. */
export const Surfaces: Story = {
  render: () => (
    <Stack gap="xl" style={{ inlineSize: '100%' }}>
      <Grid columns={4}>
        <Ladder title="Kit ramp" />
        <Ladder title="White and black" canvas={{ light: '#FFFFFF', dark: '#000000' }} />
        <Ladder title="Cool grey" canvas={coolGrey} />
        <Ladder title="Mist and navy" canvas={{ light: '#EDF2F7', dark: '#101C2B' }} />
      </Grid>
      <Heading>Outside the canvas range</Heading>
      <Grid minColumnWidth="14rem">
        <Clamped canvas={{ light: '#808080', dark: '#808080' }} />
        <Clamped canvas={{ light: '#FFEE99', dark: '#470037' }} />
      </Grid>
    </Stack>
  ),
};
