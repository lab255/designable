import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { COLOR_TOKENS } from '../engine/build';
import { Grid, Inline, Stack } from '../react/layout/Layout';
import { useTokens } from '../react/provider/DesignProvider';
import { Surface } from '../react/surface/Surface';
import { Heading, Text, type TextRole } from '../react/text/Text';

const meta = {
  title: 'Foundations/Tokens',
  parameters: { layout: 'padded', controls: { disable: true } },
  tags: ['!autodocs'],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const frame: CSSProperties = { inlineSize: 'min(72rem, 100%)', padding: 'var(--able-space-xl)' };

function Swatch({ name }: { name: string }) {
  return (
    <Stack gap="xs">
      <div
        style={{
          blockSize: 'var(--able-space-4xl)',
          borderRadius: 'var(--able-radius-medium)',
          border: 'var(--able-stroke-hairline) solid var(--able-color-separator)',
          backgroundColor: `var(--able-color-${name})`,
        }}
      />
      <Text role="caption" mono tone="secondary">{name}</Text>
    </Stack>
  );
}

/** The palette is solved, not picked: each token lands where its contrast target falls on an OKLCH ramp. */
export const Colour: Story = {
  render: () => (
    <Stack gap="xxl" style={frame}>
      <Stack gap="lg">
        <Heading level={2} role="title2">Aluminium tokens</Heading>
        <Grid minColumnWidth="9rem" gap="lg">
          {COLOR_TOKENS.map((token) => <Swatch key={token} name={kebab(token)} />)}
        </Grid>
      </Stack>
      <Stack gap="lg">
        <Heading level={2} role="title2">Web-derived</Heading>
        <Grid minColumnWidth="9rem" gap="lg">
          {['accent-hover', 'accent-pressed', 'accent-indicator', 'accent-subtle', 'on-accent-subtle', 'inverse-background', 'inverse-label',
            'danger-text', 'warning-text', 'success-text', 'info-text'].map((name) => <Swatch key={name} name={name} />)}
        </Grid>
      </Stack>
    </Stack>
  ),
};

const roles: TextRole[] = ['display1', 'display2', 'display3', 'large-title', 'title1', 'title2', 'title3', 'headline', 'lead', 'body', 'callout', 'footnote', 'caption', 'overline'];

/** Nine roles shared with Aluminium, plus fluid display roles for the web. */
export const Type: Story = {
  render: () => (
    <Stack gap="lg" style={frame}>
      {roles.map((role) => (
        <Stack key={role} gap="xxs">
          <Text role="caption" mono tone="tertiary">{role}</Text>
          <Text as="span" role={role} style={{ overflowWrap: 'anywhere' }}>Precision you can feel</Text>
        </Stack>
      ))}
    </Stack>
  ),
};

function Scale() {
  const { vars } = useTokens();
  const steps = ['xxs', 'xs', 'sm', 'md', 'lg', 'xl', 'xxl', '3xl', '4xl', '5xl', '6xl'];
  const radii = ['small', 'medium', 'large', 'xl', 'group', 'control', 'toggle'];
  return (
    <Stack gap="xxl" style={frame}>
      <Stack gap="md">
        <Heading level={2} role="title2">Space</Heading>
        {steps.map((step) => (
          <Inline key={step} gap="lg" wrap={false}>
            <Text role="caption" mono tone="tertiary" style={{ inlineSize: '4rem' }}>{step}</Text>
            <div style={{ inlineSize: `var(--able-space-${step})`, blockSize: 'var(--able-space-md)', backgroundColor: 'var(--able-color-accent)', borderRadius: 'var(--able-radius-small)' }} />
            <Text role="caption" mono tone="secondary">{vars[`--able-space-${step}`]}</Text>
          </Inline>
        ))}
      </Stack>
      <Stack gap="md">
        <Heading level={2} role="title2">Radius</Heading>
        <Inline gap="xl" align="end">
          {radii.map((name) => (
            <Stack key={name} gap="xs" align="center">
              <div style={{ inlineSize: 'var(--able-space-5xl)', blockSize: 'var(--able-space-4xl)', border: 'var(--able-stroke-strong) solid var(--able-color-strong-border)', borderRadius: `var(--able-radius-${name})` }} />
              <Text role="caption" mono tone="secondary">{name}</Text>
            </Stack>
          ))}
        </Inline>
      </Stack>
      <Stack gap="md">
        <Heading level={2} role="title2">Elevation</Heading>
        <Inline gap="xxl">
          {(['group', 'raised', 'overlay'] as const).map((variant) => (
            <Surface key={variant} variant={variant} padding="xl" style={{ inlineSize: '12rem' }}>
              <Text role="callout" tone="secondary">{variant}</Text>
            </Surface>
          ))}
        </Inline>
      </Stack>
    </Stack>
  );
}

/** A 4px grid scaled by density; radii from one base; depth from shadow, tint or stroke. */
export const SpaceShapeElevation: Story = { render: () => <Scale /> };
