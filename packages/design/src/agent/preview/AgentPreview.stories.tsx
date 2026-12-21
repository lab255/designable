'use client';

import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { AgentPreview } from '../index';
import { options, press, Review } from '../thread/__fixtures__/Review';

export default { title: 'Agent/AgentPreview', component: AgentPreview };
export const Default: StoryObj = {
  render: () => <Review compare={options()} />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    const selected = await c.findByRole('radio', { name: 'Bristol' });
    selected.focus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect(c.getByRole('radio', { name: 'Gdańsk' })).toBeChecked();
    await userEvent.keyboard('{ArrowLeft}');
    await expect(c.getByRole('radio', { name: 'Current' })).toBeChecked();
    await press(canvasElement, 'Dismiss');
    await c.findByText(/none applied/);
    await expect(canvasElement.querySelector('[data-writes]')).toHaveTextContent('0');
  },
};
export const Three: StoryObj = { render: () => <Review compare={options(3)} /> };
export const Five: StoryObj = { render: () => <Review compare={options(5)} /> };
export const Adjusting: StoryObj = {
  render: () => <Review compare={options()} />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all' || globals.purpose === 'machine') return;
    await press(canvasElement, 'Adjust…');
    const c = within(canvasElement);
    const field = await c.findByRole('textbox', { name: 'Warehouse' });
    field.focus();
    await userEvent.clear(field);
    await userEvent.keyboard('Dover');
    await waitFor(() => expect(c.getByRole('button', { name: 'Apply Bristol' })).toBeEnabled());
    await press(canvasElement, 'Apply Bristol');
    await c.findByRole('button', { name: /Moved MP-58214 to Dover/ });
    await expect(canvasElement.querySelector('[data-writes]')).toHaveTextContent('1');
  },
};
export const Applied: StoryObj = {
  render: () => <Review compare={options()} after="apply" />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all' || globals.purpose === 'machine') return;
    const child = await within(canvasElement).findByRole('button', { name: /Moved MP-58214 to Bristol/ });
    await expect(child.closest('[data-agent-parent]')).toHaveAttribute('data-agent-parent', 'call-0');
    await press(canvasElement, 'Undo');
    await within(canvasElement).findByText(/Undone/);
  },
};
export const Dismissed: StoryObj = { render: () => <Review compare={options()} after="dismiss" /> };
export const EditedTarget: StoryObj = {
  render: () => <Review compare={options()} after="stale" />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    await within(canvasElement).findByText(/Values changed since.*Out of date/);
    await expect(canvasElement.querySelector('[data-writes]')).toHaveTextContent('0');
  },
};

export const Refused: StoryObj = {
  render: () => <Review compare={options()} closedWarehouse="Bristol" />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    await waitFor(() => expect(c.getByText('Bristol is closed for stocktaking.')).toBeVisible());
    const bristol = c.getByRole('radio', { name: 'Bristol' });
    await expect(bristol).toBeChecked();
    if (globals.purpose !== 'machine') await expect(c.getByRole('button', { name: 'Apply Bristol' })).toBeDisabled();
    bristol.focus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect(c.getByText('Bristol is closed for stocktaking.')).not.toBeVisible();
    await expect(canvasElement.querySelector('[data-writes]')).toHaveTextContent('0');
  },
};
export const Confirmation: StoryObj = {
  render: () => <Review compare={{ title: 'Notify customers about the delay?', recommended: 'notice',
    options: [{ id: 'notice', label: 'Notice', calls: [{ tool: 'email', input: 'Maas Fisheries' }] }] }} />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all' || globals.purpose !== 'product') return;
    const c = within(canvasElement);
    await c.findByText('Requires confirmation');
    await press(canvasElement, 'Apply Notice');
    const dialog = await within(document.body).findByRole('alertdialog');
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus());
    await press(dialog, 'Apply Notice');
    await c.findByRole('button', { name: /Email sent/ });
  },
};
