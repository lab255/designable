'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within, waitFor } from 'storybook/test';
import { useRef, useState } from 'react';
import { Heading, Text } from '../text/Text';
import { Stack } from '../layout/Layout';
import { Button } from '../button/Button';
import { TextField } from '../field/TextField';
import { NumberField } from '../number-field/NumberField';
import { Dialog, DialogTrigger } from '../overlays';

export default {
  title: 'Components/Dialog',
  component: Dialog,
  parameters: { layout: 'fullscreen' },
  decorators: [Story => <div style={{ display: 'grid', placeItems: 'center', minBlockSize: '100dvh' }}><Story /></div>],
} satisfies Meta<typeof Dialog>;
type Story = StoryObj<typeof Dialog>;

export const Default: Story = {
  render: () => (
    <DialogTrigger>
      <Button>Rename project</Button>
      <Dialog title="Rename project" description="This name is visible to everyone in the team."
        actions={[{ role: 'cancel', label: 'Cancel' }, { role: 'default', label: 'Save' }]}>
        <TextField label="Project name" defaultValue="North Pier" />
      </Dialog>
    </DialogTrigger>
  ),
};

export const ReadOnly: Story = {
  render: () => (
    <DialogTrigger>
      <Button>Version details</Button>
      <Dialog title="Version 3.2">This release includes offline access.</Dialog>
    </DialogTrigger>
  ),
};

export const Keyboard: Story = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const trigger = within(canvasElement).getByRole('button', { name: 'Rename project' });
    await userEvent.tab();
    await expect(trigger).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    const dialog = await within(document.body).findByRole('dialog', { name: 'Rename project' });
    const input = within(dialog).getByRole('textbox', { name: 'Project name' });
    await waitFor(() => expect(input).toHaveFocus());
    await expect(input).toHaveProperty('selectionStart', 0);
    await expect(input).toHaveProperty('selectionEnd', 'North Pier'.length);
    await userEvent.keyboard('East Pier');
    await expect(input).toHaveValue('East Pier');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

/** Opened with the pointer and closed with Escape, the trigger has the focus and no ring. */
export const PointerThenEscape: Story = {
  ...Default,
  tags: ['!autodocs'],
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const trigger = within(canvasElement).getByRole('button', { name: 'Rename project' });
    await userEvent.click(trigger);
    const dialog = await within(document.body).findByRole('dialog', { name: 'Rename project' });
    await waitFor(() => expect(within(dialog).getByRole('textbox')).toHaveFocus());
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(trigger).toHaveFocus());
    await expect(trigger).not.toHaveAttribute('data-focus-visible');
    await expect(getComputedStyle(trigger).outlineWidth).toBe('0px');
  },
};

/** Open at keyboard focus for inspecting the floating surface in one kit. */
export const Open: Story = {
  ...Default,
  tags: ['!autodocs'],
  play: async ({ globals }) => {
    if (globals.kits === 'all') return;
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    const field = await within(document.body).findByRole('textbox', { name: 'Project name' });
    await waitFor(() => expect(field).toHaveFocus());
  },
};

async function openTask(title: string) {
  await userEvent.tab();
  await userEvent.keyboard('{Enter}');
  return within(document.body).findByRole('dialog', { name: title });
}

/** A number is ready to replace as soon as the dialog opens. */
export const EditQuantity: Story = {
  render: () => (
    <DialogTrigger>
      <Button>Edit quantity</Button>
      <Dialog title="Edit quantity" actions={[{ role: 'cancel', label: 'Cancel' }, { role: 'default', label: 'Save' }]}>
        <NumberField label="Quantity" defaultValue={125} />
      </Dialog>
    </DialogTrigger>
  ),
  play: async ({ globals }) => {
    if (globals.kits === 'all') return;
    const dialog = await openTask('Edit quantity');
    const input = within(dialog).getByRole('textbox', { name: 'Quantity' });
    await waitFor(() => expect(input).toHaveFocus());
    await expect(input).toHaveProperty('selectionStart', 0);
    await expect(input).toHaveProperty('selectionEnd', 3);
    await userEvent.keyboard('4');
    await expect(input).toHaveValue('4');
  },
};

/** A read-only field still receives focus and keeps its own selection. */
export const ReadOnlyField: Story = {
  render: () => (
    <DialogTrigger>
      <Button>Project reference</Button>
      <Dialog title="Project reference">
        <TextField label="Reference" defaultValue="NP-482" isReadOnly onFocus={event => event.target.setSelectionRange(3, 6)} />
      </Dialog>
    </DialogTrigger>
  ),
  play: async ({ globals }) => {
    if (globals.kits === 'all') return;
    const dialog = await openTask('Project reference');
    const input = within(dialog).getByRole('textbox', { name: 'Reference' });
    await waitFor(() => expect(input).toHaveFocus());
    await expect(input).toHaveProperty('selectionStart', 3);
    await expect(input).toHaveProperty('selectionEnd', 6);
  },
};

/** A specific field can request focus, including when a default action is present. */
export const AutoFocus: Story = {
  render: () => (
    <DialogTrigger>
      <Button>Edit delivery</Button>
      <Dialog title="Edit delivery" actions={[{ role: 'cancel', label: 'Cancel' }, { role: 'default', label: 'Save' }]}>
        <TextField label="Recipient" defaultValue="Ari Wells" />
        <TextField label="Delivery note" autoFocus defaultValue="Leave with reception"
          onFocus={event => event.target.setSelectionRange(11, 20)} />
      </Dialog>
    </DialogTrigger>
  ),
  play: async ({ globals }) => {
    if (globals.kits === 'all') return;
    const dialog = await openTask('Edit delivery');
    const note = within(dialog).getByRole('textbox', { name: 'Delivery note' });
    await waitFor(() => expect(note).toHaveFocus());
    await expect(note).toHaveProperty('selectionStart', 11);
    await expect(note).toHaveProperty('selectionEnd', 20);
  },
};

export const Fit: Story = {
  render: () => (
    <DialogTrigger>
      <Button>Version du logiciel</Button>
      <Dialog title="Version 3.2" size="fit" lang="fr" strings={{ close: 'Fermer' }}>
        Mis à jour le 12 mars.
      </Dialog>
    </DialogTrigger>
  ),
  play: async ({ globals }) => {
    if (globals.kits === 'all') return;
    const dialog = await openTask('Version 3.2');
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Fermer' })).toHaveFocus());
  },
};

function ShareProject() {
  const [address, setAddress] = useState('lee@');
  return (
    <DialogTrigger>
      <Button>Share project</Button>
      <Dialog size="small" title="Share project" actions={[
        { role: 'cancel', label: 'Cancel' },
        { role: 'default', label: 'Invite', onPress: () => address.endsWith('@northpier.co'),
          errorMessage: 'Use a @northpier.co address.' },
      ]}>
        <TextField label="Work email" type="email" value={address} onChange={setAddress} />
      </Dialog>
    </DialogTrigger>
  );
}

/** A false result leaves the entered value available for correction. */
export const Validation: Story = {
  render: () => <ShareProject />,
  play: async ({ globals }) => {
    if (globals.kits === 'all') return;
    const dialog = await openTask('Share project');
    const form = within(dialog);
    const input = form.getByRole('textbox', { name: 'Work email' });
    await waitFor(() => expect(input).toHaveFocus());
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(form.getByRole('alert')).toHaveTextContent('Use a @northpier.co address.'));
    await expect(form.getByRole('button', { name: 'Invite' })).toHaveFocus();
    await expect(input).toHaveValue('lee@');
  },
};

function Publish({ delay = 400 }: { delay?: number }) {
  const requests = useRef(0);
  return (
    <DialogTrigger>
      <Button>Publish changes</Button>
      <Dialog title="Publish changes?" description="Everyone with the project link will see the new plans." actions={[
        { role: 'cancel', label: 'Cancel' },
        { role: 'default', label: 'Publish', errorMessage: 'Connection lost. Try publishing again.',
          onPress: async () => {
            const attempt = ++requests.current;
            await new Promise(resolve => setTimeout(resolve, delay));
            if (attempt === 1) throw new Error('Offline');
          } },
      ]} />
    </DialogTrigger>
  );
}

/** A failed request keeps the task open. Retry once to complete it. */
export const Retry: Story = {
  render: () => <Publish />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const trigger = within(canvasElement).getByRole('button', { name: 'Publish changes' });
    const dialog = await openTask('Publish changes?');
    const publish = within(dialog).getByRole('button', { name: 'Publish' });
    await waitFor(() => expect(publish).toHaveFocus());
    await userEvent.keyboard('{Enter}');
    await expect(publish).toHaveAttribute('data-pending');
    await expect(publish).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(within(dialog).getByRole('alert')).toHaveTextContent('Connection lost.'));
    await expect(publish).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(trigger).toHaveFocus(), { timeout: 2500 });
  },
};

export const Pending: Story = {
  render: () => <Publish delay={6000} />,
  play: async ({ globals }) => {
    if (globals.kits === 'all') return;
    const dialog = await openTask('Publish changes?');
    const publish = within(dialog).getByRole('button', { name: 'Publish' });
    await waitFor(() => expect(publish).toHaveFocus());
    await userEvent.keyboard('{Enter}');
    await expect(publish).toHaveAttribute('data-pending');
  },
};

const sections = [
  ['Arrival', 'Meet the site lead at the east gate at 8 am. Bring a photo ID and the visitor pass from your confirmation email.'],
  ['Parking', 'Use the marked bays along Dock Street. The loading area beside the workshop must stay clear for deliveries.'],
  ['Access', 'The step-free route starts at reception. Ask the front desk for a lift key if you need to visit the mezzanine.'],
  ['The workshop', 'Leave bags in the lockers by the changing rooms. Your host will show you where to collect boots, a jacket and ear protection.'],
  ['Photography', 'Ask your host before taking photographs. Keep people and drawings for other projects out of the frame.'],
  ['Project files', 'Use the shared project folder for drawings and notes. The site lead will add a link to the visit record before you leave.'],
  ['Lunch', 'The canteen is open from noon until 2 pm. There is drinking water and a quiet room next to the entrance.'],
  ['Departure', 'Return your pass and borrowed equipment to reception. Sign out with the site lead before heading to the gate.'],
];

/** The body is a named keyboard scroll region only when the content overflows. */
export const LongContent: Story = {
  render: () => (
    <DialogTrigger>
      <Button>Review visit</Button>
      <Dialog title="Your visit to North Pier" size="large" description="Friday 8 May · 8 am to 3 pm"
        actions={[{ role: 'cancel', label: 'Back' }, { role: 'default', label: 'Confirm visit' }]}>
        {sections.map(([title, text]) => (
          <Stack key={title} gap="xs">
            <Heading level={3} role="headline">{title}</Heading>
            <Text>{text}</Text>
          </Stack>
        ))}
      </Dialog>
    </DialogTrigger>
  ),
  play: async ({ globals }) => {
    if (globals.kits === 'all') return;
    const dialog = await openTask('Your visit to North Pier');
    const panel = within(dialog);
    await waitFor(() => expect(panel.getByRole('button', { name: 'Confirm visit' })).toHaveFocus());
    const body = panel.queryByRole('region', { name: 'Your visit to North Pier' });
    if (body) {
      await userEvent.tab({ shift: true });
      await userEvent.tab({ shift: true });
      await expect(body).toHaveFocus();
      await userEvent.tab();
      await userEvent.tab();
      await expect(panel.getByRole('button', { name: 'Confirm visit' })).toHaveFocus();
    }
  },
};
