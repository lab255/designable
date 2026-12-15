import type { Meta, StoryObj } from '@storybook/react-vite';
import { toAluminiumToml } from '../engine/aluminium';
import { validateKit } from '../engine/build';
import { createKit, type Expression, type Language, type Purpose, type Scheme } from '../kit/kit';
import { Button } from '../react/button/Button';
import { TextField } from '../react/field/TextField';
import { Icon } from '../react/icon/Icon';
import { Divider, Grid, Inline, Stack } from '../react/layout/Layout';
import { DesignProvider } from '../react/provider/DesignProvider';
import { Surface } from '../react/surface/Surface';
import { Switch } from '../react/switch/Switch';
import { Heading, Text } from '../react/text/Text';

interface PlaygroundArgs {
  language: Language;
  purpose: Purpose;
  accent: string;
  neutralHue: number;
  neutralChroma: number;
  neutralContrast: number;
  radiusBase: number;
  radiusStyle: 'sharp' | 'rounded' | 'pill';
  density: 'compact' | 'regular' | 'comfortable';
  typeBase: number;
  typeRatio: number;
  controlHeight: number;
  elevation: 'flat' | 'shadow' | 'tinted';
  corners: 'round' | 'squircle';
  relief: 'inset' | 'flat' | 'pop';
  strokeContrast: number;
  motionSpeed: number;
  expression: Expression;
}

/** `scheme` comes from the toolbar, like every other story; it is not part of the kit being built. */
function Playground({ scheme = 'light', ...args }: PlaygroundArgs & { scheme?: Scheme }) {
  const kit = createKit({
    language: args.language,
    purpose: args.purpose,
    name: 'Playground',
    accent: args.accent,
    neutral: { hue: args.neutralHue, chroma: args.neutralChroma, contrast: args.neutralContrast },
    radius: { base: args.radiusBase, style: args.radiusStyle },
    density: args.density,
    typeScale: { base: args.typeBase, ratio: args.typeRatio },
    controlHeight: args.controlHeight,
    elevation: args.elevation,
    corners: args.corners,
    relief: args.relief,
    stroke: { contrast: args.strokeContrast },
    motion: { speed: args.motionSpeed },
    web: { expression: args.expression },
  });
  const warnings = validateKit(kit);

  return (
    <DesignProvider kit={kit} scheme={scheme} paint style={{ minBlockSize: '100vh', padding: 'var(--able-space-gutter)' }}>
      <Grid columns={2} gap="xxl" align="start">
        <Stack gap="group">
          <Stack gap="sm">
            <Text role="overline">Kit playground</Text>
            <Heading level={1} role="display3">Every control below is one parameter.</Heading>
            <Text role="lead" tone="secondary">
              Change a parameter in the Controls panel. Colours are re-solved for contrast, and the same kit exports to Aluminium.
            </Text>
          </Stack>
          <Surface variant="raised">
            <Stack gap="group">
              <Stack gap="xs">
                <Heading level={2} role="title3">Line 4 extruder</Heading>
                <Text tone="secondary">Barrel zones hold temperature within two degrees of setpoint.</Text>
              </Stack>
              <TextField label="Operator" placeholder="Name or badge number" prefix={<Icon name="search" />} />
              <TextField label="Melt setpoint" defaultValue="215" suffix="°C" description="Between 180 and 240." />
              <Divider />
              <Switch labelPosition="start" defaultSelected description="Hold the line if a zone drifts.">Interlock</Switch>
              <Inline gap="button" justify="end">
                <Button variant="ghost">Cancel</Button>
                <Button>Save draft</Button>
                <Button variant="solid" iconEnd={<Icon name="arrow-right" />}>Apply</Button>
              </Inline>
            </Stack>
          </Surface>
          <Inline gap="md">
            <Button variant="soft">Soft</Button>
            <Button variant="soft" tone="danger" iconStart={<Icon name="warning" />}>Stop line</Button>
            <Button variant="link" iconEnd={<Icon name="arrow-up-right" />}>Read the guide</Button>
          </Inline>
        </Stack>

        <Stack gap="lg">
          <Stack gap="xs">
            <Heading level={2} role="title3">The same kit, for Aluminium</Heading>
            <Text tone="secondary">
              Save this as <Text as="code" mono role="callout" tone="inherit">brand.kit.toml</Text> and load it with{' '}
              <Text as="code" mono role="callout" tone="inherit">DesignKit::from_toml</Text>. Native widgets get the same colours and metrics.
            </Text>
          </Stack>
          <Surface variant="sunken" padding="lg">
            <Text as="pre" mono role="footnote" tabIndex={0} aria-label="Aluminium kit as TOML" style={{ margin: 0, overflow: 'auto', whiteSpace: 'pre' }}>
              {toAluminiumToml(kit)}
            </Text>
          </Surface>
          <Surface padding="lg">
            <Stack gap="xs">
              <Heading level={3} role="headline">Validation</Heading>
              {warnings.length === 0 ? (
                <Text tone="success"><Icon name="success" /> Passes every contrast pair in light, dark and high contrast.</Text>
              ) : (
                warnings.map((w, i) => (
                  <Text key={i} tone="warning" role="callout"><Icon name="warning" /> {w.kind}: {JSON.stringify(w)}</Text>
                ))
              )}
            </Stack>
          </Surface>
        </Stack>
      </Grid>
    </DesignProvider>
  );
}

const meta = {
  title: 'Foundations/Kit playground',
  component: Playground,
  parameters: { layout: 'fullscreen' },
  tags: ['!autodocs'],
  // The playground builds its own kit; the toolbar dials are replaced by these controls.
  decorators: [(Story) => <Story />],
  render: (args, { globals, parameters }) => <Playground {...args} scheme={globals.scheme === 'kit' ? parameters.kitScheme : globals.scheme} />,
  args: {
    language: 'friendly',
    purpose: 'product',
    accent: '#2456E6',
    neutralHue: 260,
    neutralChroma: 0.01,
    neutralContrast: 0.5,
    radiusBase: 10,
    radiusStyle: 'rounded',
    density: 'regular',
    typeBase: 15,
    typeRatio: 1.2,
    controlHeight: 36,
    elevation: 'shadow',
    corners: 'round',
    relief: 'pop',
    strokeContrast: 0.4,
    motionSpeed: 1,
    expression: 'functional',
  },
  argTypes: {
    language: { control: 'inline-radio', options: ['technical', 'friendly'] },
    purpose: { control: 'inline-radio', options: ['marketing', 'product', 'machine'] },
    accent: { control: 'color' },
    neutralHue: { control: { type: 'range', min: 0, max: 360, step: 1 } },
    neutralChroma: { control: { type: 'range', min: 0, max: 0.04, step: 0.002 } },
    neutralContrast: { control: { type: 'range', min: 0, max: 1, step: 0.05 } },
    radiusBase: { control: { type: 'range', min: 0, max: 24, step: 1 } },
    radiusStyle: { control: 'inline-radio', options: ['sharp', 'rounded', 'pill'] },
    density: { control: 'inline-radio', options: ['compact', 'regular', 'comfortable'] },
    typeBase: { control: { type: 'range', min: 11, max: 20, step: 1 } },
    typeRatio: { control: { type: 'range', min: 1.1, max: 1.5, step: 0.005 } },
    controlHeight: { control: { type: 'range', min: 20, max: 64, step: 2 } },
    elevation: { control: 'inline-radio', options: ['flat', 'shadow', 'tinted'] },
    corners: { control: 'inline-radio', options: ['round', 'squircle'] },
    relief: { control: 'inline-radio', options: ['inset', 'flat', 'pop'] },
    strokeContrast: { control: { type: 'range', min: 0, max: 1, step: 0.05 } },
    motionSpeed: { control: { type: 'range', min: 0.5, max: 3, step: 0.25 } },
    expression: { control: 'inline-radio', options: ['still', 'functional', 'expressive'] },
  },
} satisfies Meta<typeof Playground>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Start from the house kit and change anything. */
export const Friendly: Story = {};

/** The other end of both dials: a square, dark, high-contrast panel. */
export const TechnicalMachine: Story = {
  args: {
    language: 'technical', purpose: 'machine', neutralHue: 255, neutralChroma: 0.006, neutralContrast: 0.8,
    radiusBase: 2, radiusStyle: 'sharp', typeBase: 15, controlHeight: 48, elevation: 'flat', relief: 'flat', strokeContrast: 0.85,
    motionSpeed: 2, expression: 'still',
  },
  parameters: { kitScheme: 'dark' },
};
