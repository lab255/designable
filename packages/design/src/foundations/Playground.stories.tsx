import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { toAluminiumToml } from '../engine/aluminium';
import { validateKit } from '../engine/build';
import { createKit, type Expression, type Language, type Press, type Purpose, type Scheme } from '../kit/kit';
import { Button } from '../react/button/Button';
import { TextField } from '../react/field/TextField';
import { Form, FormActions } from '../react/form/Form';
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
  press: Press;
  strokeContrast: number;
  motionSpeed: number;
  expression: Expression;
}

const setpointProblem = (value: string) => {
  const degrees = Number(value);
  if (value.trim() === '' || Number.isNaN(degrees)) return 'Enter the setpoint as a number, like 215.';
  if (degrees < 180 || degrees > 240) return 'Enter a setpoint between 180 and 240 °C.';
  return null;
};

/**
 * The form in the card. Each field checks itself when it is left; Apply
 * checks them all, and a refusal shows a message on each field and a summary
 * above them that takes focus and links to each one. That is `Form`'s own
 * behaviour: nothing here builds it.
 */
function ExtruderForm() {
  const [applied, setApplied] = useState(false);
  return (
    <Form
      aria-label="Line 4 extruder"
      onSubmit={(event) => {
        event.preventDefault();
        setApplied(true);
      }}
      onReset={() => setApplied(false)}
    >
      <TextField
        name="operator"
        label="Operator"
        placeholder="Name or badge number"
        prefix={<Icon name="search" />}
        isRequired
        errorMessage={({ validationDetails }) => (validationDetails.valueMissing ? 'Enter the operator’s name or badge number.' : undefined)}
        onChange={() => setApplied(false)}
      />
      <TextField
        name="setpoint"
        label="Melt setpoint"
        defaultValue="215"
        inputMode="decimal"
        suffix="°C"
        description="Between 180 and 240."
        validate={setpointProblem}
        onChange={() => setApplied(false)}
      />
      <Divider />
      <Switch name="interlock" labelPosition="start" defaultSelected description="Hold the line if a zone drifts.">Interlock</Switch>
      <FormActions align="end">
        <Button type="reset" variant="ghost">Cancel</Button>
        <Button>Save draft</Button>
        <Button type="submit" variant="solid" iconEnd={<Icon name="arrow-right" />} state={applied ? 'success' : 'idle'} successLabel="Applied">
          Apply
        </Button>
      </FormActions>
    </Form>
  );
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
    press: args.press,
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
              <ExtruderForm />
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
    relief: 'flat',
    press: 'subtle',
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
    press: { control: 'inline-radio', options: ['none', 'subtle', 'firm', 'exaggerated'] },
    strokeContrast: { control: { type: 'range', min: 0, max: 1, step: 0.05 } },
    motionSpeed: { control: { type: 'range', min: 0.5, max: 3, step: 0.25 } },
    expression: { control: 'inline-radio', options: ['still', 'functional', 'expressive'] },
  },
} satisfies Meta<typeof Playground>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Start from the house kit and change anything. */
export const Friendly: Story = {};

/**
 * Journey: the form refuses a setpoint outside its range. Leaving the field
 * shows its message; Apply with problems moves focus to a summary that names
 * how many there are and links to each; fixing them lets Apply through.
 */
export const Validation: Story = {
  args: { language: 'technical', purpose: 'machine' },
  parameters: { kitScheme: 'dark' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const setpoint = canvas.getByRole('textbox', { name: 'Melt setpoint' });
    const operator = canvas.getByRole('textbox', { name: /Operator/ });
    const apply = canvas.getByRole('button', { name: 'Apply' });

    // On blur: the field says what is wrong, in its own description.
    await userEvent.clear(setpoint);
    await userEvent.type(setpoint, '300');
    await userEvent.tab();
    await waitFor(() => expect(setpoint).toHaveAccessibleDescription(/between 180 and 240/));
    await expect(setpoint).toBeInvalid();

    // On submit: both fields carry a message and the summary takes focus.
    await userEvent.click(apply);
    const summary = await canvas.findByRole('group', { name: 'Fix 2 problems to continue' });
    await waitFor(() => expect(summary).toHaveFocus());
    await expect(operator).toHaveAccessibleDescription(/Enter the operator/);
    // The summary uses the fields' own words, not the browser's.
    await expect(within(summary).getByRole('link', { name: /Enter the operator/ })).toBeVisible();

    // Each line of the summary puts focus in its field.
    await userEvent.click(within(summary).getByRole('link', { name: /setpoint between 180 and 240/ }));
    await expect(setpoint).toHaveFocus();
    await userEvent.clear(setpoint);
    await userEvent.type(setpoint, '220');
    await userEvent.click(operator);
    await userEvent.type(operator, 'M. Okafor, 4417');
    await userEvent.click(apply);
    await waitFor(() => expect(canvas.getByRole('button', { name: 'Applied' })).toBeVisible());
    await expect(canvas.queryByRole('group', { name: /problems? to continue/ })).toBeNull();
  },
};

/** The other end of both dials: a square, dark, high-contrast panel. */
export const TechnicalMachine: Story = {
  args: {
    language: 'technical', purpose: 'machine', neutralHue: 255, neutralChroma: 0.006, neutralContrast: 0.8,
    radiusBase: 2, radiusStyle: 'sharp', typeBase: 15, controlHeight: 48, elevation: 'flat', relief: 'flat', strokeContrast: 0.85,
    motionSpeed: 2, expression: 'still',
  },
  parameters: { kitScheme: 'dark' },
};
