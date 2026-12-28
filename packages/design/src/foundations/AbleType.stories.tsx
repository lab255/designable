'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type ReactNode } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { createKit, type Typeface } from '../index';
import { families as names } from '../kit/typeface';
import { Readout } from '../machine/readout/Readout';
import { Button } from '../react/button/Button';
import { Divider, Grid, Inline, Stack } from '../react/layout/Layout';
import { DesignProvider, useKit } from '../react/provider/DesignProvider';
import { Heading, Text, type TextRole } from '../react/text/Text';

export default {
  title: 'Typography/Able Type',
  parameters: { controls: { disable: true }, specimen: true },
  tags: ['!autodocs'],
} satisfies Meta;

type Face = Exclude<Typeface, 'system'>;

function Sheet({ face, children }: { face?: Face; children: ReactNode }) {
  const { language, purpose, accent, web } = useKit();
  const typeface = face ?? (web.typeface && web.typeface !== 'system' ? web.typeface : 'able');
  return (
    <DesignProvider kit={createKit({ language, purpose, accent, typeface })} scheme="inherit"
      style={{ inlineSize: 'min(100%, 58rem)', containerType: 'inline-size' }}>
      <Stack gap="xl">
        <Inline justify="between" align="baseline">
          <Text role="overline">Able Type</Text>
          <Text role="footnote" mono tone="secondary">{names[typeface]}</Text>
        </Inline>
        <Divider />
        {children}
      </Stack>
    </DesignProvider>
  );
}

function Lettering() {
  return (
    <Stack gap="lg">
      <Heading level={1} role="display1">Tidal forms</Heading>
      <Text role="lead">At low tide, fine lines of quartz appear in the black sand.</Text>
      <Divider />
      <Text role="title2" tone="accent">Il1 · O0 · rn/m · 8B · 5S</Text>
      <Text>Isle 1, North Quay · Buoy <Text as="span" role="callout" mono>O0–B85S</Text></Text>
    </Stack>
  );
}

/** The toolbar switches the cut. System shows the standard Able specimen. */
export const Specimen: StoryObj = {
  render: () => (
    <Sheet>
      <Lettering />
      <Divider />
      <Grid minColumnWidth="12rem">
        {[100, 400, 600, 900].map(weight => (
          <Stack gap="sm" key={weight}>
            <Text role="caption" mono tone="secondary">{weight}</Text>
            <Text role="display2" style={{ fontWeight: weight }}>Rå 39</Text>
          </Stack>
        ))}
      </Grid>
    </Sheet>
  ),
};

export const Variants: StoryObj = {
  parameters: { specimen: 'all' },
  render: () => (
    <Grid columns={3} gap="xxl" style={{ inlineSize: 'min(100%, 78rem)' }}>
      {(Object.keys(names) as Face[]).map(face => <Sheet key={face} face={face}><Lettering /></Sheet>)}
    </Grid>
  ),
};

/** Emphasis uses the drawn italic, not a slanted roman. */
export const Italics: StoryObj = {
  parameters: { specimen: 'all' },
  render: () => (
    <Grid columns={3} gap="xxl" style={{ inlineSize: 'min(100%, 78rem)' }}>
      {(Object.keys(names) as Face[]).map(face => (
        <Sheet key={face} face={face}>
          <Heading level={2} role="display3">High water, <em>just before dawn</em></Heading>
          <Text role="lead">The pilot reads the log aloud: <em>quay clear, fog lifting by eight.</em></Text>
          <Text>Ferries to Oban <em>may</em> run late. <strong>Check the <em>Morning Journal</em> before you travel.</strong></Text>
        </Sheet>
      ))}
    </Grid>
  ),
};

const copy: Record<TextRole, string> = {
  display1: 'Soundings',
  display2: 'High water',
  display3: 'A spring tide',
  'large-title': 'West of the breakwater',
  title1: 'Coastal survey',
  title2: 'The harbour mouth',
  title3: 'Depth and distance',
  headline: 'Between the two buoys',
  lead: 'An hour on either side of dawn.',
  body: 'The tide turns just as the morning ferries leave the quay.',
  callout: 'Allow for the current at the narrowest point.',
  footnote: 'Heights are relative to chart datum.',
  caption: 'Updated at 06:45 UTC',
  overline: 'Field notes',
};

export const Roles: StoryObj = {
  render: () => (
    <Sheet>
      {(Object.keys(copy) as TextRole[]).map(role => (
        <Inline key={role} align="baseline" justify="between">
          <Text role={role}>{copy[role]}</Text>
          <Text role="caption" mono tone="secondary">{role}</Text>
        </Inline>
      ))}
      <Divider />
      <Readout label="Depth" value={10.5} precision={2} unit="m" />
    </Sheet>
  ),
};

function TideGauge() {
  const [next, setNext] = useState(false);
  return (
    <Sheet>
      <Readout label="Water level" value={next ? 18.08 : 11.11} precision={2} unit="m" />
      <Divider />
      {['North pier', 'West pier', 'Harbour mouth'].map((station, index) => (
        <Inline key={station} justify="between" align="baseline">
          <Text role="callout">{station}</Text>
          <Inline gap="xl">
            <Text role="callout" mono tone="secondary">0{index + 6}:00</Text>
            <Text role="headline" numeric>{(next ? ['18.08', '16.36', '14.29'] : ['11.11', '10.00', '10.45'])[index]} m</Text>
          </Inline>
        </Inline>
      ))}
      <Inline><Button variant="outline" tone="neutral" onPress={() => setNext(!next)}>Change sample</Button></Inline>
    </Sheet>
  );
}

export const Readings: StoryObj = {
  render: () => <TideGauge />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const button = canvas.getAllByRole('button', { name: 'Change sample' })[0]!;
    const gauge = canvas.getAllByRole('status', { name: 'Water level' })[0]!;
    await document.fonts.ready;
    const widths = () => Array.from(canvasElement.querySelectorAll('.able-MachineValue, [data-numeric]'), el => el.getBoundingClientRect().width);
    const before = widths();
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(gauge).toHaveTextContent('18.08');
    await expect(widths()).toEqual(before);
    await expect(button).toHaveFocus();
  },
};
