'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Input, TextField } from 'react-aria-components';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { toAluminiumToml } from '../engine/aluminium';
import { validateKit, type KitWarning } from '../engine/build';
import { createKit, type Expression, type Language, type Press, type Purpose, type Scheme } from '../kit/kit';
import { Button } from '../react/button/Button';
import { FieldControl, FieldDescription, FieldError, FieldLabel } from '../react/field/Field';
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
  press: Press | 'kit';
  strokeContrast: number;
  motionSpeed: number;
  expression: Expression;
}

function warningMessage(w: KitWarning): string {
  switch (w.kind) {
    case 'parameter':
      return `${w.name} is outside its range. Using ${w.used} in place of ${w.value}.`;
    case 'contrast':
      return `${w.foreground} on ${w.background} in ${w.appearance} measures ${w.ratio.toFixed(2)}:1. Increase contrast to reach ${w.minimum}:1.`;
    case 'hitTarget':
      return `Increase the control height to at least ${w.minimum} px for ${w.platform}.`;
    case 'canvas':
      return `The ${w.scheme} canvas exceeds the safe range for ${w.reason}. Using ${w.used} in place of ${w.value}.`;
    case 'canvas-native':
      return 'Custom canvas colours apply only on the web. Aluminium uses its native surfaces.';
    case 'texture':
      return 'Machine kits suppress texture to keep readings clear.';
  }
}

const operatorError = 'Enter a name or badge number.';
const setpointError = 'Enter a number from 180 to 240.';

function invalidSetpoint(value: string) {
  return !/^\d+(?:\.\d+)?$/.test(value) || Number(value) < 180 || Number(value) > 240;
}

// Measure the error at the current width and type scale, including wrapped lines.
function ErrorSlot({ message }: { message: string }) {
  return (
    <div style={{ display: 'grid' }}>
      <span className="able-Field-error" aria-hidden="true" style={{ gridArea: '1 / 1', visibility: 'hidden' }}>
        <Icon name="danger" />
        <span className="able-Field-errorText">{message}</span>
      </span>
      <FieldError style={{ gridArea: '1 / 1' }}>{message}</FieldError>
    </div>
  );
}

function ExtruderForm() {
  const [result, setResult] = useState<'saved' | 'applied'>();
  const [operatorInvalid, setOperatorInvalid] = useState(false);
  const [setpointInvalid, setSetpointInvalid] = useState(false);
  const clearResult = () => setResult(undefined);
  return (
    <Form
      aria-label="Line 4 extruder"
      validationBehavior="aria"
      onSubmit={(event) => {
        event.preventDefault();
        const draft = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('name') === 'draft';
        const fields = new FormData(event.currentTarget);
        const operator = String(fields.get('operator')).trim();
        const setpoint = String(fields.get('setpoint')).trim();
        const missingOperator = !draft && !operator;
        const badSetpoint = (!draft || !!setpoint) && invalidSetpoint(setpoint);
        setOperatorInvalid(missingOperator);
        setSetpointInvalid(badSetpoint);
        if (missingOperator || badSetpoint) {
          clearResult();
          const name = missingOperator ? 'operator' : 'setpoint';
          event.currentTarget.querySelector<HTMLInputElement>(`input[name="${name}"]`)?.focus();
          return;
        }
        setResult(draft ? 'saved' : 'applied');
      }}
      errorSummary={false}
      onReset={() => {
        clearResult();
        setOperatorInvalid(false);
        setSetpointInvalid(false);
      }}
    >
      <TextField
        className="able-Field" data-size="regular" name="operator" isRequired
        isInvalid={operatorInvalid}
        onChange={() => { clearResult(); setOperatorInvalid(false); }}
      >
        <FieldLabel necessity="required">Operator</FieldLabel>
        <FieldControl>
          <span className="able-Field-adornment" data-slot="prefix"><Icon name="search" /></span>
          <Input className="able-Field-input" />
        </FieldControl>
        <FieldDescription>Name or badge number.</FieldDescription>
        <ErrorSlot message={operatorError} />
      </TextField>
      <TextField
        className="able-Field" data-size="regular" name="setpoint" isRequired
        defaultValue="215"
        inputMode="decimal"
        isInvalid={setpointInvalid}
        onChange={() => { clearResult(); setSetpointInvalid(false); }}
        onBlur={(event) => {
          const value = event.target.value.trim();
          if (value) setSetpointInvalid(invalidSetpoint(value));
        }}
      >
        <FieldLabel necessity="required">Melt setpoint</FieldLabel>
        <FieldControl>
          <Input className="able-Field-input" />
          <span className="able-Field-adornment" data-slot="suffix">°C</span>
        </FieldControl>
        <FieldDescription>Between 180 and 240.</FieldDescription>
        <ErrorSlot message={setpointError} />
      </TextField>
      <Divider />
      <Switch name="interlock" onChange={clearResult} labelPosition="start" defaultSelected description="Hold the line if a zone drifts.">Interlock</Switch>
      <FormActions align="end">
        <Button type="reset" variant="ghost">Cancel</Button>
        <Button type="submit" name="draft" state={result === 'saved' ? 'success' : 'idle'} successLabel="Saved">Save draft</Button>
        <Button type="submit" variant="solid" iconEnd={<Icon name="arrow-right" />} state={result === 'applied' ? 'success' : 'idle'} successLabel="Applied">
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
    press: args.press === 'kit' ? undefined : args.press,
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
              <Heading level={3} role="headline">Kit validation</Heading>
              {warnings.length === 0 ? (
                <Text tone="success"><Icon name="success" /> Passes every contrast pair in light, dark and high contrast.</Text>
              ) : (
                warnings.map((w, i) => (
                  <Text key={i} tone="warning" role="callout"><Icon name="warning" /> {warningMessage(w)}</Text>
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
    accent: '#0E7EA6',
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
    press: 'kit',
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
    relief: { control: 'inline-radio', options: ['flat', 'pop', 'inset'] },
    press: { control: 'inline-radio', options: ['kit', 'none', 'subtle', 'firm', 'exaggerated'] },
    strokeContrast: { control: { type: 'range', min: 0, max: 1, step: 0.05 } },
    motionSpeed: { control: { type: 'range', min: 0.5, max: 3, step: 0.25 } },
    expression: { control: 'inline-radio', options: ['still', 'functional', 'expressive'] },
  },
} satisfies Meta<typeof Playground>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Start from the house kit and change anything. */
export const Friendly: Story = {};

/** The other end of both dials, a square, dark, high-contrast panel. */
export const TechnicalMachine: Story = {
  args: {
    language: 'technical', purpose: 'machine', neutralHue: 255, neutralChroma: 0.006, neutralContrast: 0.8,
    radiusBase: 2, radiusStyle: 'sharp', typeBase: 15, controlHeight: 48, elevation: 'flat', relief: 'flat',
    strokeContrast: 0.85, motionSpeed: 2, expression: 'still',
  },
  parameters: { kitScheme: 'dark' },
};

/** Drafts may be incomplete. Errors sit beneath the hints and the first invalid field gets focus. */
export const Validation: Story = {
  ...TechnicalMachine,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const setpoint = canvas.getByRole('textbox', { name: 'Melt setpoint' });
    const operator = canvas.getByRole('textbox', { name: /Operator/ });
    const draft = canvas.getByRole('button', { name: 'Save draft' });
    const apply = canvas.getByRole('button', { name: 'Apply' });
    const positions = () => [operator, setpoint, draft, apply].map(el => el.getBoundingClientRect().top);
    const initial = positions();

    await userEvent.clear(setpoint);
    await userEvent.click(draft);
    await expect(await canvas.findByRole('button', { name: 'Saved' })).toBeVisible();
    await userEvent.click(apply);
    await waitFor(() => expect(operator).toHaveFocus());
    await expect(operator).toHaveAccessibleDescription(/Name or badge number\. Enter a name or badge number\./);
    await expect(setpoint).toHaveAccessibleDescription(/Between 180 and 240\. Enter a number from 180 to 240\./);
    await expect(canvas.getByText('Name or badge number.')).toBeVisible();
    await expect(canvas.getByText('Between 180 and 240.')).toBeVisible();
    await expect(positions()).toEqual(initial);

    await userEvent.type(setpoint, '300');
    await userEvent.tab();
    await waitFor(() => expect(setpoint).toBeInvalid());
    await userEvent.click(draft);
    await waitFor(() => expect(setpoint).toHaveFocus());
    await expect(operator).toBeValid();
    await expect(positions()).toEqual(initial);

    await userEvent.clear(setpoint);
    await userEvent.keyboard('215x');
    await userEvent.click(draft);
    await waitFor(() => expect(setpoint).toHaveFocus());
    await userEvent.clear(setpoint);
    await userEvent.keyboard('220');
    await userEvent.click(draft);
    await expect(await canvas.findByRole('button', { name: 'Saved' })).toBeVisible();
    await userEvent.type(operator, '4417');
    await userEvent.click(apply);
    await expect(await canvas.findByRole('button', { name: 'Applied' })).toBeVisible();
    await expect(positions()).toEqual(initial);
  },
};
