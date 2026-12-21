'use client';

import { parseDate } from '@internationalized/date';
import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import {
  Checkbox, ComboBox, DateField, InlineEdit, ListBoxItem, NumberField, Radio, RadioGroup,
  Segment, SegmentedControl, Select, Slider, Stack, Switch, TextArea, TextField,
} from '../index';

export default { title: 'Components/ValuePreview' };

export const Default: StoryObj<{ frame: number }> = {
  args: { frame: 1 },
  parameters: { layoutShift: { agentStates: [0, 1, 2, 0] } },
  render: ({ frame }) => {
    const city = [undefined, 'Gdańsk', 'Port of Antwerp-Bruges'][frame];
    const name = [undefined, 'Rail', 'Next departure after customs clearance'][frame];
    return <Stack gap="lg" style={{ inlineSize: 'min(100%, 28rem)', font: 'var(--able-text-body)',
      color: 'var(--able-color-label)', letterSpacing: 'var(--able-text-body-tracking)' }}>
      <TextField label="Warehouse" defaultValue="Rotterdam" size="small" ghostValue={city} />
      <NumberField label="Handling fee" size="small" prefix="€" defaultValue={42} ghostValue={frame ? '38' : undefined} />
      <TextArea label="Delivery notes" minRows={2} maxRows={2} defaultValue="Gate 5"
        ghostValue={frame ? 'Gate 7\nLeave with the receiving desk.\nConfirm the booking.' : undefined} />
      <Select label="Departure" defaultValue="sea" ghostValue={name}>
        <ListBoxItem id="sea">Sea</ListBoxItem><ListBoxItem id="rail">Rail</ListBoxItem>
      </Select>
      <ComboBox label="Destination" defaultInputValue="Rotterdam" ghostValue={city}>
        <ListBoxItem id="rtm">Rotterdam</ListBoxItem><ListBoxItem id="gdn">Gdańsk</ListBoxItem>
      </ComboBox>
      <ComboBox label="Ports of call" selectionMode="multiple" defaultValue={['rtm', 'ham']} ghostValue={city}>
        <ListBoxItem id="rtm">Rotterdam</ListBoxItem><ListBoxItem id="ham">Hamburg</ListBoxItem>
        <ListBoxItem id="gdn">Gdańsk</ListBoxItem>
      </ComboBox>
      <DateField label="Arrival" defaultValue={parseDate('2026-11-12')} ghostValue={frame ? '14/11/2026' : undefined} />
      <InlineEdit label="Carrier" value="North Sea Cargo" ghostValue={frame ? 'Baltic Rail' : undefined} onSave={() => {}} />
      <Switch ghostValue={frame ? true : undefined}>Priority service</Switch>
      <Checkbox ghostValue={frame ? true : undefined}>Request a signature</Checkbox>
      <RadioGroup label="Handling" defaultValue="standard" ghostValue={frame ? 'fragile' : undefined}>
        <Radio value="standard">Standard</Radio><Radio value="fragile">Fragile</Radio>
      </RadioGroup>
      <SegmentedControl size="small" aria-label="Billing" defaultValue="monthly" ghostValue={frame ? 'annual' : undefined}>
        <Segment value="monthly">Monthly</Segment><Segment value="annual">Annual</Segment>
      </SegmentedControl>
      <Slider label="Capacity" defaultValue={35} ghostValue={frame ? (frame === 1 ? 72 : 95) : undefined} />
    </Stack>;
  },
  play: async ({ canvasElement, globals, args }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const warehouse = canvas.getByRole('textbox', { name: 'Warehouse' });
    await expect(warehouse).toHaveValue('Rotterdam');
    await expect(canvas.getByRole('switch')).not.toBeChecked();
    await expect(canvas.getByRole('radio', { name: 'Monthly' })).toBeChecked();
    const ports = canvas.getByRole('combobox', { name: 'Ports of call' });
    const values = ports.closest<HTMLElement>('.able-ComboBox-values')!;
    if (args.frame) {
      await expect(values).not.toBeVisible();
      await expect(values).toHaveStyle({ pointerEvents: 'none' });
      ports.focus();
      await waitFor(() => expect(within(values).getByText('Hamburg')).toBeVisible());
    }
    const trigger = canvas.getByRole('button', { name: /Edit Carrier/ });
    trigger.focus();
    await userEvent.keyboard('{Enter}');
    await expect(canvas.getByRole('textbox', { name: 'Carrier' })).toHaveValue('North Sea Cargo');
    await userEvent.keyboard('{Escape}');
    await expect(trigger).toHaveFocus();
  },
};
