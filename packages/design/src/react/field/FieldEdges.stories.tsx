import type { Meta, StoryObj } from '@storybook/react-vite';
import { useMemo } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { createKit, type Language, type Purpose } from '../../kit';
import { Button } from '../button/Button';
import { ComboBox } from '../combobox/ComboBox';
import { DateField } from '../date-field/DateField';
import { DatePicker } from '../date-picker/DatePicker';
import { Icon } from '../icon/Icon';
import { Stack } from '../layout/Layout';
import { ListBoxItem } from '../listbox/ListBox';
import { NumberField } from '../number-field/NumberField';
import { PasswordField } from '../password-field/PasswordField';
import { DesignProvider, useScheme } from '../provider/DesignProvider';
import { SearchField } from '../search-field/SearchField';
import { Select } from '../select/Select';
import type { Size } from '../shared';
import { TagField } from '../tag-field/TagField';
import { TextArea } from '../text-area/TextArea';
import { TextField } from './TextField';

const meta = {
  title: 'Components/Field',
  tags: ['!autodocs'],
  // The row of every kit takes the width it needs.
  decorators: [(Story, { parameters }) => (parameters.layout === 'fullscreen' ? <Story /> : <div style={{ inlineSize: 'min(20rem, 88vw)' }}><Story /></div>)],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const sites = ['Bristol', 'Leeds', 'Gdańsk'].map((name) => <ListBoxItem key={name} id={name}>{name}</ListBoxItem>);

/**
 * Journey: the whole box is the field. A press two pixels inside any edge,
 * on an icon or in the gap beside it, puts the caret in the text. Buttons in
 * the box keep their own presses.
 *
 * DateField and TimeField are not here: React Aria handles a press on their
 * box, and it ignores the events a test makes up.
 */
export const EveryEdge: Story = {
  render: () => (
    <Stack gap="lg">
      <TextField label="Site name" defaultValue="Bristol works" />
      <TextField label="Contact" type="email" prefix={<Icon name="link" />} defaultValue="ada@example.com" />
      <TextField label="Width" suffix="mm" defaultValue="1200" />
      <TextField label="Address" rows={3} defaultValue="4 Dock Lane" />
      <TextArea label="Notes for the crew" defaultValue="Ring at the gate." />
      <NumberField label="Units" defaultValue={12} />
      <NumberField label="Floor" hideStepper defaultValue={3} />
      <SearchField label="Search orders" defaultValue="MP-58214" />
      <PasswordField label="Password" defaultValue="correct horse" />
      <TagField label="Recipients" defaultValue={['ada@example.com']} />
      <ComboBox label="Depot" defaultValue="Leeds">{sites}</ComboBox>
      <ComboBox label="Sites" selectionMode="multiple" defaultValue={['Bristol']}>{sites}</ComboBox>
      <Select label="Region">{sites}</Select>
      <DatePicker label="Due" />
    </Stack>
  ),
  play: async ({ canvasElement, globals, step }) => {
    if (globals.kits === 'all') return;
    for (const box of canvasElement.querySelectorAll<HTMLElement>('.able-Field-control')) {
      const name = box.closest('.able-Field')!.querySelector('.able-Field-label')!.textContent!;
      await step(name, async () => {
        box.scrollIntoView({ block: 'center' });
        const { left, right, top, bottom } = box.getBoundingClientRect();
        const middle = (top + bottom) / 2;
        const centre = (left + right) / 2;
        const points: [string, number, number][] = [['start', left + 2, middle], ['end', right - 2, middle], ['top', centre, top + 2], ['bottom', centre, bottom - 2]];
        for (const [edge, clientX, clientY] of points) {
          const target = document.elementFromPoint(clientX, clientY)!;
          await expect(box.contains(target), `${name}: the ${edge} edge is inside the field`).toBe(true);
          // A button in the box, or a box that is one, answers for itself.
          if (target.closest('button')) continue;
          (document.activeElement as HTMLElement | null)?.blur();
          await userEvent.pointer([{ keys: '[MouseLeft]', target, coords: { clientX, clientY } }]);
          await waitFor(() => expect(box.contains(document.activeElement), `${name}: a press at the ${edge} edge focuses it`).toBe(true));
          const input = box.querySelector<HTMLElement>('.able-Field-input');
          if (input) await expect(input, `${name}: ${edge}`).toHaveFocus();
        }
        for (const adornment of box.querySelectorAll<HTMLElement>('.able-Field-adornment')) {
          (document.activeElement as HTMLElement | null)?.blur();
          const at = adornment.getBoundingClientRect();
          await userEvent.pointer([{ keys: '[MouseLeft]', target: adornment, coords: { clientX: at.left + at.width / 2, clientY: at.top + at.height / 2 } }]);
          await expect(box.querySelector('.able-Field-input')).toHaveFocus();
        }
      });
    }
    // A press past the text leaves the caret at its end, ready to add to it.
    const width = within(canvasElement).getByRole<HTMLInputElement>('textbox', { name: 'Width' });
    const unit = width.closest('.able-Field-control')!.querySelector('.able-Field-adornment')!;
    await userEvent.pointer([{ keys: '[MouseLeft]', target: unit, coords: { clientX: unit.getBoundingClientRect().left, clientY: unit.getBoundingClientRect().top } }]);
    await userEvent.keyboard('0');
    await expect(width).toHaveValue('12000');
  },
};

const sizes: Size[] = ['small', 'regular', 'large'];
const densities = ['compact', 'regular', 'comfortable'] as const;
const kits = (['technical', 'friendly'] as Language[]).flatMap((language) => (['marketing', 'product', 'machine'] as Purpose[]).map((purpose) => ({ language, purpose })));

function Row({ language, purpose, density, size }: { language: Language; purpose: Purpose; density: (typeof densities)[number]; size: Size }) {
  const kit = useMemo(() => createKit({ language, purpose }), [language, purpose]);
  const scheme = useScheme();
  return (
    <DesignProvider kit={kit} scheme={scheme} density={density}>
      <div data-row={`${language} ${purpose}, ${density}, ${size}`} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 20rem), 1fr))', gap: '0.5rem', alignItems: 'start' }}>
        <Button size={size}>Book</Button>
        <TextField aria-label="Text" size={size} defaultValue="Bristol" />
        <TextField aria-label="With a unit" size={size} suffix="mm" defaultValue="1200" />
        <NumberField aria-label="Number" size={size} defaultValue={12} />
        <SearchField aria-label="Search" size={size} defaultValue="Leeds" />
        <PasswordField aria-label="Password" size={size} defaultValue="lantern" />
        <Select aria-label="Select" size={size} defaultSelectedKey="Leeds">{sites}</Select>
        <ComboBox aria-label="Combo box" size={size} defaultValue="Leeds">{sites}</ComboBox>
        <ComboBox aria-label="Combo box, several" size={size} selectionMode="multiple" defaultValue={['Leeds']}>{sites}</ComboBox>
        <DateField aria-label="Date" size={size} />
        <DatePicker aria-label="Due" size={size} />
      </div>
    </DesignProvider>
  );
}

/** Every field is exactly as tall as a button of its size, in every kit and density, so a row of them shares both its edges. Only for measuring, so nothing in it takes focus. */
export const SameHeight: Story = {
  parameters: { layout: 'fullscreen' },
  render: () => <div inert>{kits.flatMap((kit) => densities.flatMap((density) => sizes.map((size) => <Row key={`${kit.language}-${kit.purpose}-${density}-${size}`} {...kit} density={density} size={size} />)))}</div>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const wrong: string[] = [];
    const rows = canvasElement.querySelectorAll<HTMLElement>('[data-row]');
    await expect(rows).toHaveLength(54);
    for (const row of rows) {
      const height = row.querySelector('.able-Button')!.getBoundingClientRect().height;
      for (const box of row.querySelectorAll<HTMLElement>('.able-Field-control')) {
        const own = box.getBoundingClientRect().height;
        const name = box.querySelector('[aria-label]')?.getAttribute('aria-label') ?? box.className;
        if (Math.abs(own - height) > 0.1) wrong.push(`${row.dataset.row}: ${name} is ${own}, the button ${height}`);
        // Axe measures the button itself, even when a pseudo-element extends its reach.
        const input = box.querySelector('.able-Field-input')?.getBoundingClientRect();
        for (const button of box.querySelectorAll('.able-Field-button, .able-NumberField-step')) {
          const target = button.getBoundingClientRect();
          if (Math.min(target.width, target.height) < 24) wrong.push(`${row.dataset.row}: ${name} target is ${target.width} × ${target.height}`);
          if (input && input.right > target.left && target.right > input.left) wrong.push(`${row.dataset.row}: ${name} input overlaps its button`);
        }
      }
    }
    await expect(wrong).toEqual([]);
  },
};
