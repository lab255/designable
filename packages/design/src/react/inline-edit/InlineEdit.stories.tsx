'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { Stack } from '../layout/Layout';
import { Text } from '../text/Text';
import { InlineEdit, type InlineEditProps } from './InlineEdit';

const meta = {
  title: 'Components/InlineEdit',
  component: InlineEdit,
  args: { label: 'Project name', value: 'Northfield line 4', onSave: fn(), isRequired: true },
  decorators: [(Story) => <div style={{ inlineSize: 'min(22rem, 100vw - 5rem)' }}><Story /></div>],
} satisfies Meta<typeof InlineEdit>;

export default meta;
type Story = StoryObj<typeof meta>;

function Stateful({ value, onSave, ...rest }: InlineEditProps) {
  const [saved, setSaved] = useState(value);
  return <InlineEdit {...rest} value={saved} onSave={async (next) => { await onSave(next); setSaved(next); }} />;
}

export const Default: Story = { render: (args) => <Stateful {...args} /> };

/** The name of the thing the page is about, with its properties beneath. */
export const InAHeader: Story = {
  render: (args) => (
    <Stack gap="md">
      <div>
        <Stateful {...args} look="title" />
        <Text as="p" tone="secondary">Commissioned in March, 14 devices</Text>
      </div>
      <Stateful {...args} showLabel label="Site contact" value="Priya Raman" />
      <Stateful {...args} showLabel label="Description" value="" placeholder="Add a description" isRequired={false} />
      <InlineEdit {...args} showLabel label="Serial number" value="AX-20418" isDisabled />
    </Stack>
  ),
};

/**
 * Labelled properties on their own. Opening one swaps the text for a field and two buttons in the
 * same box, so nothing below it moves. The layout gate presses the first of these.
 */
export const Properties: Story = {
  render: (args) => (
    <Stack gap="md">
      <Stateful {...args} showLabel label="Site contact" value="Priya Raman" />
      <Stateful {...args} showLabel label="Cost centre" value="OPS-114 Northfield" />
      <Stateful {...args} showLabel label="Description" value="" placeholder="Add a description" isRequired={false} />
    </Stack>
  ),
};

/** Open for editing, to check that the text has not moved. */
export const Editing: Story = {
  tags: ['!autodocs'],
  render: (args) => <Stateful {...args} look="title" />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    await userEvent.click(within(canvasElement).getByRole('button'));
  },
};

/** Journey: cancel, be refused, fail to save, then save. Focus never gets lost. */
export const RenameByKeyboard: Story = {
  tags: ['!autodocs'],
  render: (args) => <Stateful {...args} />,
  args: { onSave: fn() },
  play: async ({ canvasElement, args, globals }) => {
    if (globals.kits === 'all') return;
    const onSave = args.onSave as ReturnType<typeof fn>;
    onSave.mockReset();
    onSave.mockRejectedValueOnce(new Error('Someone else is editing this. Try again in a moment.'));
    const canvas = within(canvasElement);
    const value = () => canvas.getByRole('button', { name: /Edit Project name/ });
    await userEvent.tab();
    await expect(value()).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    let field = await canvas.findByRole('textbox', { name: 'Project name' });
    await waitFor(() => expect(field).toHaveFocus());
    await userEvent.keyboard('Nonsense{Escape}');
    await waitFor(() => expect(value()).toHaveFocus());
    await expect(value()).toHaveAccessibleName('Edit Project name: Northfield line 4');

    await userEvent.keyboard('{Enter}');
    field = await canvas.findByRole('textbox', { name: 'Project name' });
    await waitFor(() => expect(field).toHaveFocus());
    await userEvent.clear(field);
    await userEvent.keyboard('{Enter}');
    await expect(field).toHaveAccessibleDescription('Enter a project name.');
    await userEvent.keyboard('Northfield line 5{Enter}');
    await waitFor(() => expect(field).toHaveAccessibleDescription('Someone else is editing this. Try again in a moment.'));
    await expect(field).toHaveValue('Northfield line 5');
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(value()).toHaveFocus());
    await expect(value()).toHaveAccessibleName('Edit Project name: Northfield line 5');
    await expect(canvas.getByRole('status')).toHaveTextContent('Project name saved');
  },
};

/** Another language: every word the control adds comes from `strings` or a MessagesProvider. */
export const Translated: Story = {
  render: () => (
    <div lang="de">
      <Stateful
        label="Projektname"
        value="Linie 4 Nordfeld"
        isRequired
        onSave={() => {}}
        strings={{ edit: (label) => `${label} bearbeiten:`, save: 'Speichern', cancel: 'Abbrechen', saved: (label) => `${label} gespeichert`, required: (label) => `${label} fehlt.` }}
      />
    </div>
  ),
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    await userEvent.tab();
    await expect(canvas.getByRole('button')).toHaveAccessibleName('Projektname bearbeiten: Linie 4 Nordfeld');
    await userEvent.keyboard('{Enter}');
    const field = await canvas.findByRole('textbox', { name: 'Projektname' });
    await waitFor(() => expect(field).toHaveFocus());
    await expect(canvas.getByRole('button', { name: 'Speichern' })).toBeVisible();
    await userEvent.clear(field);
    await userEvent.keyboard('{Enter}');
    await expect(field).toHaveAccessibleDescription('Projektname fehlt.');
    await userEvent.keyboard('Linie 5 Nordfeld{Enter}');
    await waitFor(() => expect(canvas.getByRole('status')).toHaveTextContent('Projektname gespeichert'));
  },
};
