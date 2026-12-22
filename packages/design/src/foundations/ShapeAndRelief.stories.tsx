import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties, ReactNode } from 'react';
import { createKit, LANGUAGES, type Corners, type KitOptions, type Language, type Purpose, type Relief } from '../kit/kit';
import { buildTokens } from '../tokens/build';
import { Button } from '../react/button/Button';
import { Checkbox } from '../react/checkbox/Checkbox';
import { TextField } from '../react/field/TextField';
import { Icon } from '../react/icon/Icon';
import { Grid, Inline, Stack } from '../react/layout/Layout';
import { ListBoxItem } from '../react/listbox/ListBox';
import { NumberField } from '../react/number-field/NumberField';
import { DesignProvider } from '../react/provider/DesignProvider';
import { Radio, RadioGroup } from '../react/radio/Radio';
import { Segment, SegmentedControl } from '../react/segmented-control/SegmentedControl';
import { Select } from '../react/select/Select';
import { Slider } from '../react/slider/Slider';
import { Surface } from '../react/surface/Surface';
import { Switch } from '../react/switch/Switch';
import { Text } from '../react/text/Text';
import { ToggleButton, ToggleButtonGroup } from '../react/toggle-button/ToggleButton';

type Radius = number | 'pill';

const SCHEMES = ['light', 'dark'] as const;
const RELIEFS: Relief[] = ['flat', 'pop', 'inset'];
const CORNERS: Corners[] = ['round', 'squircle'];

const says: Record<Relief, string> = {
  flat: 'Flat · Start here for most interfaces.',
  pop: 'Pop · For depth, prefer raised controls that sink when pressed.',
  inset: 'Inset · Use sparingly for wells. Controls sit low even at rest.',
};

/** Shows a button as it looks under a finger. */
const held = (el: HTMLButtonElement | null) => { el?.setAttribute('data-pressed', 'true'); };

/** The controls that have a shape or a depth, in one small working panel. */
function Controls({ name }: { name: string }) {
  return (
    <Stack gap="group">
      <Inline gap="control">
        <Button variant="solid">Start</Button>
        <Button variant="solid" ref={held}>Held</Button>
        <Button variant="soft">Soft</Button>
        <Button>Outline</Button>
        <Button ref={held}>Held</Button>
        <Button isDisabled>Off</Button>
      </Inline>
      <Inline gap="control">
        <Button variant="solid" tone="danger">Stop</Button>
        <ToggleButtonGroup variant="outline" aria-label={`Alignment, ${name}`} defaultSelectedKeys={['left']} disallowEmptySelection>
          <ToggleButton id="left">Left</ToggleButton>
          <ToggleButton id="centre">Centre</ToggleButton>
          <ToggleButton id="right">Right</ToggleButton>
        </ToggleButtonGroup>
      </Inline>
      <SegmentedControl aria-label={`Period, ${name}`} defaultValue="week" fullWidth>
        <Segment value="day">Day</Segment>
        <Segment value="week">Week</Segment>
        <Segment value="month">Month</Segment>
      </SegmentedControl>
      <Grid columns={2} gap="control">
        <TextField label="Batch" defaultValue="A-1042" />
        <Select label="Line" defaultValue="north">
          <ListBoxItem id="north">North line</ListBoxItem>
          <ListBoxItem id="east">East line</ListBoxItem>
        </Select>
        <NumberField label="Seats" defaultValue={8} minValue={0} />
        <TextField label="Contact" placeholder="Name" isInvalid errorMessage="Enter a name." />
      </Grid>
      <Slider label="Speed" defaultValue={60} />
      <Inline gap="lg">
        <Switch defaultSelected>Fan</Switch>
        <Switch>Lamp</Switch>
        <Checkbox defaultSelected>Log</Checkbox>
        <Checkbox>Print</Checkbox>
      </Inline>
      <RadioGroup label="Shift" orientation="horizontal" defaultValue="day">
        <Radio value="day">Day</Radio>
        <Radio value="night">Night</Radio>
      </RadioGroup>
    </Stack>
  );
}

const cell: CSSProperties = { padding: 'var(--able-space-xl)', minInlineSize: 0 };
const board = (min: string): CSSProperties => ({ display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(min(${min}, 100%), 1fr))` });

function Caption({ children }: { children: ReactNode }) {
  return <Text role="overline" tone="secondary">{children}</Text>;
}

interface Dials { language: Language; purpose: Purpose; radius: Radius }

function Matrix({ language, purpose, radius }: Dials) {
  return (
    <>
      {RELIEFS.map((relief) => (
        <div key={relief} style={board('22rem')}>
          {SCHEMES.flatMap((scheme) =>
            CORNERS.map((corners) => {
              const name = `${relief}, ${String(corners)}, ${scheme}`;
              return (
                <DesignProvider key={name} kit={createKit({ language, purpose, radius, corners, relief })} scheme={scheme} paint style={cell}>
                  <Stack gap="lg">
                    <Stack gap="xxs">
                      <Caption>{String(corners)}</Caption>
                      <Text role="footnote" tone="secondary">{says[relief]}</Text>
                    </Stack>
                    <Controls name={name} />
                  </Stack>
                </DesignProvider>
              );
            }),
          )}
        </div>
      ))}
    </>
  );
}

/** One corner at drawing-board size: the arc a kit asks for, and the superellipse that replaces it. */
function Corner({ radius, kit }: { radius: number; kit: KitOptions }) {
  const scale = 12;
  const tokens = buildTokens(createKit({ ...kit, radius, corners: 'squircle' }));
  const grown = parseFloat(tokens.squircleVars['--able-radius-control'] ?? '0') * 16;
  const line = (r: number, shape: string, color: string, dashed = false): CSSProperties => ({
    position: 'absolute',
    inset: 0,
    border: `var(--able-stroke-strong) ${dashed ? 'dashed' : 'solid'} ${color}`,
    borderRadius: `${r * scale}px`,
    cornerShape: shape,
  } as CSSProperties);
  return (
    <div
      role="img"
      aria-label={`A corner of radius ${radius}. The squircle starts to curve ${Math.round(grown - radius)} pixels earlier than the arc and bends less sharply in the middle.`}
      style={{ position: 'relative', blockSize: '19rem', overflow: 'clip' }}
    >
      <div style={{ position: 'absolute', insetBlockStart: '1rem', insetInlineStart: '1rem', inlineSize: '60rem', blockSize: '60rem' }}>
        <div style={line(radius, 'round', 'var(--able-color-chart-2)', true)} />
        <div style={line(grown, 'squircle', 'var(--able-color-accent)')} />
      </div>
    </div>
  );
}

/** A legend mark. A drawn line, not a character. */
function Key({ color, dashed = false }: { color: string; dashed?: boolean }) {
  return (
    <span
      aria-hidden="true"
      style={{
        display: 'inline-block',
        inlineSize: 'var(--able-space-xl)',
        marginInlineEnd: 'var(--able-space-xs)',
        verticalAlign: 'middle',
        borderBlockStart: `var(--able-stroke-strong) ${dashed ? 'dashed' : 'solid'} ${color}`,
      }}
    />
  );
}

function Geometry({ language, purpose, radius }: Dials) {
  const size = radius === 'pill' ? 12 : Math.max(4, radius);
  return (
    <div style={board('26rem')}>
      {SCHEMES.map((scheme) => (
        <DesignProvider key={scheme} kit={createKit({ language, purpose, radius: size })} scheme={scheme} paint style={cell}>
          <Stack gap="group">
            <Corner radius={size} kit={{ language, purpose }} />
            <Inline gap="lg">
              <Text role="footnote"><Key color="var(--able-color-chart-2)" dashed />Round, {size} px, twelve times life size</Text>
              <Text role="footnote"><Key color="var(--able-color-accent)" />Squircle that replaces it</Text>
            </Inline>
            {CORNERS.map((corners) => (
              <DesignProvider key={String(corners)} kit={createKit({ language, purpose, radius: size, corners })} scheme={scheme}>
                <Stack gap="sm">
                  <Caption>{String(corners)}, three times life size</Caption>
                  <div style={{ zoom: 3 }}>
                    <Inline gap="control">
                      <Button variant="solid" iconOnly aria-label={`Start, ${String(corners)}`}><Icon name="play" /></Button>
                      <Button>Pause</Button>
                    </Inline>
                  </div>
                </Stack>
              </DesignProvider>
            ))}
          </Stack>
        </DesignProvider>
      ))}
    </div>
  );
}

const LADDER: Radius[] = [0, 4, 8, 12, 16, 24, 'pill'];

function Ladder({ purpose, corners }: { purpose: Purpose; corners: Corners }) {
  return (
    <>
      {LANGUAGES.flatMap((language) =>
        SCHEMES.map((scheme) => (
          <div key={`${language}-${scheme}`} style={board('20rem')}>
            {LADDER.map((radius) => (
              <DesignProvider key={radius} kit={createKit({ language, purpose, radius, corners })} scheme={scheme} paint style={cell}>
                <Stack gap="md">
                  <Caption>{language}, {radius === 'pill' ? 'pill' : `${radius} px`}</Caption>
                  <Surface variant="raised" padding="lg">
                    <Stack gap="md">
                      <TextField label="Operator" defaultValue="Ada Okafor" suffix="Day" />
                      <NumberField label="Setpoint" defaultValue={215} size="small" />
                      <SegmentedControl aria-label={`Mode, ${language}, ${radius}, ${scheme}`} defaultValue="auto" fullWidth>
                        <Segment value="auto">Auto</Segment>
                        <Segment value="manual">Manual</Segment>
                      </SegmentedControl>
                      <Inline gap="control">
                        <Button variant="solid">Apply</Button>
                        <Button>Cancel</Button>
                        <Switch defaultSelected aria-label={`Interlock, ${language}, ${radius}, ${scheme}`} />
                      </Inline>
                    </Stack>
                  </Surface>
                </Stack>
              </DesignProvider>
            ))}
          </div>
        )),
      )}
    </>
  );
}

/** The toolbar's dials, with a radius that shows the geometry when it is left to the kit. */
function dials(globals: Record<string, unknown>): Dials & { corners: Corners } {
  // A URL hands over 0 as a number, so it is compared as text.
  const radius = String(globals.radius ?? 'kit');
  return {
    language: (globals.language as Language) ?? 'friendly',
    purpose: (globals.purpose as Purpose) ?? 'product',
    radius: radius === '' || radius === 'kit' ? 12 : radius === 'pill' ? 'pill' : Number(radius),
    corners: (globals.corners as Corners) ?? 'round',
  };
}

/**
 * Three kit parameters shape every control: `radius`, `corners` and `relief`.
 * They work with any language and purpose, and no component knows which is set.
 *
 * These pages build their own kits. The toolbar's language, purpose and radius
 * still apply; scheme, corners and relief are laid out side by side.
 */
const meta = {
  title: 'Foundations/Shape and relief',
  parameters: { layout: 'fullscreen' },
  decorators: [(Story) => <Story />],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** Flat is the default. Prefer pop for depth. Inset recesses even resting controls, so reserve it for wells. Compare Start with Held to see how each responds to a press. */
export const ReliefAndCorners: Story = {
  render: (_, { globals }) => <Matrix {...dials(globals)} />,
};

/** The arc and the superellipse laid over each other, then the same controls in each, enlarged. */
export const Squircle: Story = {
  name: 'Squircle against arc',
  render: (_, { globals }) => <Geometry {...dials(globals)} />,
};

/** The whole scale follows one number. Large surfaces stop growing before they turn into blobs. */
export const RadiusLadder: Story = {
  render: (_, { globals }) => <Ladder {...dials(globals)} />,
};
