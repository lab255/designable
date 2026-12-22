import type { Meta, StoryObj } from '@storybook/react-vite';
import { useMemo, useState, type ReactNode } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { createKit, type Press as PressLevel } from '../../kit/kit';
import { Icon } from '../icon/Icon';
import { Inline, Stack } from '../layout/Layout';
import { DesignProvider, useKit, useScheme } from '../provider/DesignProvider';
import { Segment, SegmentedControl } from '../segmented-control/SegmentedControl';
import { ToggleButton } from '../toggle-button/ToggleButton';
import { Text } from '../text/Text';
import { MenuItem } from '../menu/Menu';
import { ButtonGroup } from './ButtonGroup';
import { MenuButton } from './MenuButton';
import { SplitButton } from './SplitButton';
import { Button, ButtonLink, type ButtonState } from './Button';

const meta = {
  title: 'Components/Button',
  component: Button,
  args: { children: 'Continue', onPress: fn() },
  argTypes: {
    variant: { control: 'inline-radio', options: ['solid', 'soft', 'outline', 'ghost', 'link'] },
    tone: { control: 'inline-radio', options: ['accent', 'neutral', 'danger'] },
    size: { control: 'inline-radio', options: ['small', 'regular', 'large'] },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The primary action. A view has one. */
export const Primary: Story = { args: { variant: 'solid' } };

const variants = ['solid', 'soft', 'outline', 'ghost', 'link'] as const;
const tones = ['accent', 'neutral', 'danger'] as const;

/** Five variants in three tones. Weight falls from left to right. */
export const Variants: Story = {
  render: (args) => (
    <Stack gap="lg">
      {tones.map((tone) => (
        <Inline key={tone} gap="md">
          {variants.map((variant) => (
            <Button key={variant} {...args} variant={variant} tone={tone}>
              {variant[0]!.toUpperCase() + variant.slice(1)}
            </Button>
          ))}
        </Inline>
      ))}
    </Stack>
  ),
};

export const Sizes: Story = {
  render: (args) => (
    <Inline gap="md">
      <Button {...args} variant="solid" size="small">Small</Button>
      <Button {...args} variant="solid" size="regular">Regular</Button>
      <Button {...args} variant="solid" size="large">Large</Button>
    </Inline>
  ),
};

/** Hold Send for alternatives. As the toolbar narrows, Settings goes into More first. */
export const WithIcons: Story = {
  render: function MessageActions(args) {
    const [status, setStatus] = useState('Draft saved');
    return (
      <Stack style={{ inlineSize: 'min(100%, 36rem)' }}>
        <Inline wrap={false}>
          <SplitButton
            label="Send"
            menuLabel="More ways to send"
            variant="solid"
            size={args.size}
            iconStart={<Icon name="arrow-right" />}
            longPress
            onPress={(event) => { args.onPress?.(event); setStatus('Message sent'); }}
            onAction={() => setStatus('Scheduled for tomorrow')}
          >
            <MenuItem id="later">Send tomorrow</MenuItem>
          </SplitButton>
          <ButtonGroup overflow="menu" aria-label="Message actions" moreLabel="More message actions">
            <MenuButton
              label="Attach"
              size={args.size}
              priority={2}
              iconStart={<Icon name="add" />}
              onAction={(key) => setStatus(key === 'file' ? 'File attached' : 'Link attached')}
            >
              <MenuItem id="file">File</MenuItem>
              <MenuItem id="link">Link</MenuItem>
            </MenuButton>
            <Button size={args.size} priority={1} iconStart={<Icon name="copy" />} onPress={() => setStatus('Message copied')}>
              Copy
            </Button>
            <Button size={args.size} collapseBelow={360} variant="ghost" iconOnly aria-label="Settings" onPress={() => setStatus('Settings opened')}>
              <Icon name="settings" />
            </Button>
          </ButtonGroup>
        </Inline>
        <Text role="footnote" tone="secondary"><span role="status">{status}</span></Text>
      </Stack>
    );
  },
};

function QuietToolbar() {
  const kit = useKit();
  const quiet = useMemo(() => createKit({ language: kit.language, purpose: kit.purpose, iconInk: 'quiet' }), [kit]);
  return (
    <DesignProvider kit={quiet} scheme={useScheme()}>
      <Stack>
        {(['small', 'regular'] as const).map(size => (
          <Inline key={size}>
            <Button size={size} variant="ghost" iconOnly aria-label="More actions"><Icon name="more" /></Button>
            <Button size={size} variant="ghost" iconOnly aria-label="Expand"><Icon name="chevron-down" /></Button>
            <Button size={size} variant="ghost" iconOnly aria-label="Close" isDisabled><Icon name="close" /></Button>
            <Button size={size} variant="ghost" iconOnly aria-label="Search"><Icon name="search" /></Button>
            <ToggleButton size={size} variant="ghost" iconOnly aria-label="Show details" defaultSelected={size === 'regular'}><Icon name="info" /></ToggleButton>
          </Inline>
        ))}
      </Stack>
    </DesignProvider>
  );
}

/** Quiet ink yields to full ink on interaction and in high contrast. */
export const QuietIcons: Story = { render: () => <QuietToolbar /> };

/**
 * Disabled. It explains nothing, so prefer leaving a button enabled and
 * saying what is missing.
 */
export const Disabled: Story = {
  render: (args) => (
    <Inline gap="md">
      <Button {...args} variant="solid" isDisabled>Solid</Button>
      <Button {...args} variant="soft" isDisabled>Soft</Button>
      <Button {...args} isDisabled>Outline</Button>
      <Button {...args} variant="ghost" isDisabled>Ghost</Button>
    </Inline>
  ),
};

/** The current kit with one parameter changed: how far a button gives under a press. */
function PressKit({ press, children }: { press: PressLevel; children: ReactNode }) {
  const kit = useKit();
  const scheme = useScheme();
  const changed = useMemo(() => createKit({ language: kit.language, purpose: kit.purpose, press }), [kit.language, kit.purpose, press]);
  return <DesignProvider kit={changed} scheme={scheme}>{children}</DesignProvider>;
}

const presses: Array<{ press: PressLevel; note: string }> = [
  { press: 'none', note: 'Colour alone answers. The default in technical kits and in machine kits.' },
  { press: 'subtle', note: 'Each edge comes in 0.25 px. The default in friendly product and marketing kits.' },
  { press: 'firm', note: 'Each edge comes in 1 px.' },
  { press: 'exaggerated', note: 'Each edge comes in 2.5 px.' },
];

/**
 * The kit's `press` parameter: `none`, `subtle`, `firm` or `exaggerated`. Each pair shows a
 * button at rest and held down. The body draws in by the same few pixels on a
 * wide button as on a small one; the label, the box and the focus ring do not
 * move. Machine kits default to `none`, but any level set on purpose applies there too.
 */
export const Press: Story = {
  render: () => (
    <Stack gap="lg">
      {presses.map(({ press, note }) => (
        <PressKit key={press} press={press}>
          <Stack gap="xs">
            <Text role="footnote" tone="secondary"><strong>{press}</strong>: {note}</Text>
            <Inline gap="md">
              <Button variant="solid">Publish</Button>
              <Button variant="solid" data-held="">Publish</Button>
              <Button iconStart={<Icon name="download" />}>Download the full report</Button>
              <Button iconStart={<Icon name="download" />} data-held="">Download the full report</Button>
              <Button variant="soft" iconOnly aria-label="Bookmark"><Icon name="bookmark" /></Button>
              <Button variant="soft" iconOnly aria-label="Bookmark, held" data-held=""><Icon name="bookmark" /></Button>
            </Inline>
          </Stack>
        </PressKit>
      ))}
    </Stack>
  ),
  play: async ({ canvasElement }) => {
    // Shows the held state in every kit at once. Pressing the buttons beside them shows the real thing.
    canvasElement.querySelectorAll('[data-held]').forEach((el) => el.setAttribute('data-pressed', 'true'));
  },
};

const states: ButtonState[] = ['idle', 'pending', 'success', 'error'];

/**
 * A button with an icon shows its state in the icon's own box: spinner, tick,
 * alert. Nothing else changes, so the four are the same size. Icon-only
 * buttons do the same.
 */
export const StatesWithIcon: Story = {
  render: () => (
    <Stack gap="lg">
      <Inline gap="md">
        {states.map((state) => (
          <Button key={state} variant="solid" state={state} iconStart={<Icon name="upload" />}>Upload</Button>
        ))}
      </Inline>
      <Inline gap="md">
        {states.map((state) => (
          <Button key={state} state={state} iconEnd={<Icon name="arrow-right" />}>Send invoice</Button>
        ))}
      </Inline>
      <Inline gap="md">
        {states.map((state) => (
          <Button key={state} variant="soft" state={state} iconOnly aria-label="Refresh"><Icon name="retry" /></Button>
        ))}
      </Inline>
    </Stack>
  ),
};

/**
 * Without an icon, the words can change instead. Every wording is laid out
 * in one cell, so the button is as wide as the longest of them from the
 * start and nothing beside it moves.
 */
export const StateLabels: Story = {
  render: () => (
    <Stack gap="lg">
      <Inline gap="md">
        {states.map((state) => (
          <Button key={state} variant="solid" state={state} pendingLabel="Saving…" successLabel="Saved" errorLabel="Couldn’t save">
            Save changes
          </Button>
        ))}
      </Inline>
      <Inline gap="md">
        {states.map((state) => (
          <Button key={state} state={state} pendingLabel="Sending…" successLabel="Sent" errorLabel="Not sent">
            Send
          </Button>
        ))}
      </Inline>
    </Stack>
  ),
};

/**
 * Without an icon or state labels, or with `stateIndicator="icon"`, the
 * indicator takes the label's place and the label keeps the width. Sign in
 * uses the three slashes while waiting.
 */
export const StateIndicator: Story = {
  render: ({ size }) => (
    <Stack gap="lg">
      <Inline gap="md">
        {states.map((state) => (
          <Button key={state} size={size} variant="solid" state={state}>Save changes</Button>
        ))}
      </Inline>
      <Inline gap="md">
        {states.map((state) => (
          <Button key={state} size={size} state={state} stateIndicator="icon" spinnerVariant="slashes" pendingLabel="Signing in" successLabel="Signed in" errorLabel="Sign-in failed">
            Sign in
          </Button>
        ))}
      </Inline>
    </Stack>
  ),
};

/**
 * `spinnerVariant` draws the waiting spinner as a `ring` (the default), `dots`
 * or `slashes`. The ring and the slashes move smoothly; the dots step round
 * one dot at a time. Leave it out to follow the kit's `spinner` parameter.
 */
export const SpinnerStyles: Story = {
  render: () => (
    <Stack gap="lg">
      {(['ring', 'dots', 'slashes'] as const).map((style) => (
        <Inline key={style} gap="md">
          <Button variant="solid" state="pending" spinnerVariant={style} iconStart={<Icon name="upload" />}>Upload</Button>
          <Button state="pending" spinnerVariant={style}>Save changes</Button>
          <Button variant="soft" state="pending" spinnerVariant={style} iconOnly aria-label="Refreshing"><Icon name="retry" /></Button>
          <Button size="small" state="pending" spinnerVariant={style} pendingLabel="Sending…" stateIndicator="icon" iconStart={<Icon name="arrow-right" />}>Send</Button>
        </Inline>
      ))}
    </Stack>
  ),
};

/** A spinner of your own, a tick and an alert of your own. The kit's spinner is the default. */
export const CustomIndicators: Story = {
  render: () => (
    <Inline gap="md">
      <Button state="pending" iconStart={<Icon name="download" />} spinner={<Icon name="clock" />}>Export</Button>
      <Button state="success" iconStart={<Icon name="download" />} successIcon={<Icon name="success" />}>Export</Button>
      <Button state="error" iconStart={<Icon name="download" />} errorIcon={<Icon name="warning" />}>Export</Button>
    </Inline>
  ),
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Give the button an `action` and it follows the promise: pending until it
 * settles, then done or failed for a moment, then back to rest. Press each
 * to see it; the second always fails.
 */
export const Action: Story = {
  render: () => (
    <Inline gap="md">
      <Button variant="solid" iconStart={<Icon name="upload" />} action={() => wait(1200)}>Publish</Button>
      <Button action={() => wait(1200).then(() => Promise.reject(new Error('offline')))} pendingLabel="Saving…" successLabel="Saved" errorLabel="Couldn’t save">
        Save draft
      </Button>
      <Button variant="ghost" iconOnly aria-label="Copy link" action={() => wait(300)}><Icon name="copy" /></Button>
    </Inline>
  ),
};

/**
 * `iconTransition="morph"` draws the icon's strokes out and the next one's
 * in, instead of cross-fading. Press to compare with the default beside it.
 */
export const IconTransition: Story = {
  render: () => (
    <Inline gap="md">
      <Button iconStart={<Icon name="bookmark" />} action={() => wait(900)}>Fade</Button>
      <Button iconStart={<Icon name="bookmark" />} iconTransition="morph" action={() => wait(900)}>Morph</Button>
      <Button variant="soft" iconOnly aria-label="Add to favourites" iconTransition="morph" action={() => wait(900)}><Icon name="heart" /></Button>
    </Inline>
  ),
};

function Controlled() {
  const [state, setState] = useState<ButtonState>('idle');
  return (
    <Stack gap="md">
      <Inline gap="md">
        <Button variant="solid" state={state} iconStart={<Icon name="shield" />} pendingLabel="Verifying…" successLabel="Verified" errorLabel="Not verified">
          Verify domain
        </Button>
      </Inline>
      <Inline gap="xs">
        {states.map((each) => (
          <Button key={each} size="small" variant={each === state ? 'soft' : 'ghost'} onPress={() => setState(each)}>{each}</Button>
        ))}
      </Inline>
    </Stack>
  );
}

/** Set `state` yourself and the button stays there until you change it: for work the page tracks. */
export const ControlledState: Story = { render: () => <Controlled /> };

const transitions = [
  { mode: 'fade', note: 'The default. The old words go, then the new ones come.' },
  { mode: 'morph', note: 'The part two labels share slides to its new centre while the words around it change: “Verif” between Verify, Verifying… and Verified, “erified” into Not verified.' },
  { mode: 'zoom', note: 'The words cross-fade and the glyph grows in.' },
  { mode: 'none', note: 'An instant swap.' },
] as const;

function Transitions() {
  const [state, setState] = useState<ButtonState>('idle');
  return (
    <Stack gap="lg">
      <SegmentedControl size="small" aria-label="State of every button" value={state} onChange={(next) => setState(next as ButtonState)}>
        {states.map((each) => <Segment key={each} value={each}>{each}</Segment>)}
      </SegmentedControl>
      {transitions.map(({ mode, note }) => (
        <Stack key={mode} gap="xs">
          <Text role="footnote" tone="secondary"><strong>{mode}</strong>: {note}</Text>
          <Inline gap="md">
            <Button variant="solid" state={state} labelTransition={mode} iconStart={<Icon name="shield" />} pendingLabel="Verifying…" successLabel="Verified" errorLabel="Not verified">
              Verify
            </Button>
            <Button state={state} labelTransition={mode} pendingLabel="Copying…" successLabel="Copied" errorLabel="Couldn’t copy">
              Copy
            </Button>
          </Inline>
        </Stack>
      ))}
    </Stack>
  );
}

/**
 * `labelTransition`: how the words change between states. Pick a state above
 * and every row changes at once. Each button is as wide as its longest label
 * from the start, so nothing beside it moves in any mode.
 */
export const LabelTransition: Story = {
  render: () => <Transitions />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const verify = canvas.getAllByRole('button', { name: 'Verify' });
    const boxes = verify.map((button) => button.getBoundingClientRect());
    // Morph labels sit centred in their box at rest, exactly where a fading label sits.
    const offCentre = () => [...canvasElement.querySelectorAll('.able-TextMorph')].map((morph) => {
      const box = morph.getBoundingClientRect();
      const text = morph.querySelector('.able-TextMorph-line')!.getBoundingClientRect();
      return Math.abs(text.left + text.width / 2 - (box.left + box.width / 2)) <= 0.5;
    });
    await expect(offCentre().every(Boolean)).toBe(true);
    const morphLabels = [...canvasElement.querySelectorAll<HTMLElement>('.able-Button-label[data-morph]')];
    const fadeLabels = [...canvasElement.querySelectorAll<HTMLElement>('[data-label-transition="fade"] .able-Button-label')];
    // As wide as the fading labels: both reserve the longest wording.
    await expect(morphLabels.map((label, i) => Math.abs(label.getBoundingClientRect().width - fadeLabels[i]!.getBoundingClientRect().width) <= 0.5)).toEqual([true, true]);
    await userEvent.click(canvas.getByRole('radio', { name: 'pending' }));
    // While the words change, nothing in a morph label moves up or down: the baseline holds at every frame.
    const tops = new Map<Element, Set<number>>();
    for (let frame = 0; frame < 30; frame += 1) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      for (const label of morphLabels) {
        const at = tops.get(label) ?? new Set<number>();
        for (const part of label.querySelectorAll('.able-TextMorph-part')) at.add(Math.round((part.getBoundingClientRect().top - label.getBoundingClientRect().top) * 100));
        tops.set(label, at);
      }
    }
    for (const at of tops.values()) await expect(at.size).toBe(1);
    await waitFor(() => expect(offCentre().every(Boolean)).toBe(true));
    await userEvent.click(canvas.getByRole('radio', { name: 'success' }));
    // One clean name in every mode, morph included: no doubled or hidden words are read.
    await waitFor(() => expect(canvas.getAllByRole('button', { name: 'Verified' })).toHaveLength(4));
    const after = canvas.getAllByRole('button', { name: 'Verified' }).map((button) => button.getBoundingClientRect());
    await expect(after.map((box) => [box.x, box.y, box.width, box.height])).toEqual(boxes.map((box) => [box.x, box.y, box.width, box.height]));
    await userEvent.click(canvas.getByRole('radio', { name: 'idle' }));
    await waitFor(() => expect(canvas.getAllByRole('button', { name: 'Verify' })).toHaveLength(4));
  },
};

export const AsLink: Story = {
  render: () => (
    <Inline gap="md">
      <ButtonLink href="#pricing" variant="solid" iconEnd={<Icon name="arrow-right" />}>See pricing</ButtonLink>
      <ButtonLink href="#docs" variant="link" iconEnd={<Icon name="arrow-up-right" />}>Read the docs</ButtonLink>
    </Inline>
  ),
};

export const FullWidth: Story = {
  render: (args) => (
    <Stack gap="control" style={{ inlineSize: 'min(20rem, 88vw)' }}>
      <Button {...args} variant="solid" fullWidth>Create account</Button>
      <Button {...args} fullWidth>Sign in instead</Button>
      <Text role="footnote" tone="secondary" align="center">No card needed.</Text>
    </Stack>
  ),
};

/** Keyboard focus, on every variant. The ring stands off the button so it reads on any fill. */
export const Focus: Story = {
  render: (args) => (
    <Inline gap="lg">
      {variants.map((variant) => (
        <Button key={variant} {...args} variant={variant}>{variant[0]!.toUpperCase() + variant.slice(1)}</Button>
      ))}
    </Inline>
  ),
  play: async ({ canvasElement }) => {
    // Shows the state in every kit at once. The keyboard journeys test the real thing.
    canvasElement.querySelectorAll('.able-Button').forEach((el) => el.setAttribute('data-focus-visible', 'true'));
  },
};

/** Journey: reach the button with Tab, press it with Enter and with Space. */
export const KeyboardPress: Story = {
  args: { variant: 'solid', children: 'Send' },
  tags: ['!autodocs'],
  play: async ({ canvasElement, args }) => {
    const button = within(canvasElement).getByRole('button', { name: 'Send' });
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard(' ');
    await expect(args.onPress).toHaveBeenCalledTimes(2);
  },
};

/**
 * Journey: press with Enter, wait through pending to done. The button keeps
 * focus and its size, ignores a second press while it works, and each state
 * is in its accessible name and announced.
 */
export const KeyboardAction: Story = {
  tags: ['!autodocs'],
  render: (args) => (
    <Button variant="solid" iconStart={<Icon name="upload" />} onPress={args.onPress} action={() => wait(400)} resetDelay={600}>
      Publish
    </Button>
  ),
  play: async ({ canvasElement, args, globals }) => {
    if (globals.kits === 'all') return;
    const button = within(canvasElement).getByRole('button');
    const before = button.getBoundingClientRect();
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(button).toHaveAccessibleName('Publish in progress');
    await expect(button).toHaveAttribute('aria-disabled', 'true');
    await userEvent.keyboard('{Enter}');
    await expect(args.onPress).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(button).toHaveAccessibleName('Publish done'));
    await expect(button).toHaveFocus();
    const after = button.getBoundingClientRect();
    await expect([after.width, after.height]).toEqual([before.width, before.height]);
    await waitFor(() => expect(button).toHaveAccessibleName('Publish'), { timeout: 2000 });
  },
};

/** Journey: a failed action says so in the label and to assistive technology, then lets you try again. */
export const KeyboardActionFails: Story = {
  tags: ['!autodocs'],
  render: () => (
    <Button action={() => wait(200).then(() => Promise.reject(new Error('offline')))} resetDelay={600} pendingLabel="Saving…" successLabel="Saved" errorLabel="Couldn’t save">
      Save draft
    </Button>
  ),
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const button = within(canvasElement).getByRole('button');
    const width = button.getBoundingClientRect().width;
    button.focus();
    await userEvent.keyboard(' ');
    await expect(button).toHaveAccessibleName('Saving…');
    // Focus has gone elsewhere by the time it fails: the failure is still announced, and it interrupts.
    button.blur();
    await waitFor(() => expect(button).toHaveAccessibleName('Couldn’t save'));
    await waitFor(() => expect(document.querySelector('[data-able-announcer="assertive"]')).toHaveTextContent('Couldn’t save'));
    await expect(button.getBoundingClientRect().width).toBe(width);
    await waitFor(() => expect(button).toHaveAccessibleName('Save draft'), { timeout: 2000 });
  },
};
