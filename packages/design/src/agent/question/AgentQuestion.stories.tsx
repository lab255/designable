'use client';

import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { AgentPane, AgentQuestion, AgentTarget } from '../index';
import { choice, press, Review } from '../thread/__fixtures__/Review';

export default { title: 'Agent/AgentQuestion', component: AgentQuestion };
export const Choice: StoryObj = {
  render: () => <Review question={choice}>
    <div style={{ blockSize: '8rem' }}><AgentTarget id="orders/postcode" label="Postcode">BS1 4D?</AgentTarget></div>
    <AgentPane defaultOpen placement="dock" /></Review>,
  play: async ({ globals, canvasElement }) => {
    if (globals.kits === 'all') return;
    await press(canvasElement, 'BS1 4DJ');
    await waitFor(() => expect(canvasElement.querySelector('.able-AgentQuestion')).toBeNull());
  },
};
export const Other: StoryObj = {
  render: () => <Review question={choice} />,
  play: async ({ globals, canvasElement }) => {
    if (globals.kits === 'all' || globals.purpose === 'machine') return;
    const c = within(canvasElement);
    await c.findByRole('button', { name: 'Skip' });
    c.getByRole('textbox').focus();
    await userEvent.keyboard('BS1 4DL');
    const send = c.getByRole('button', { name: 'Send' });
    await expect(send).toHaveAttribute('data-variant', 'outline');
    await userEvent.click(send);
    await c.findByText('BS1 4DL', { selector: '[data-result]' });
  },
};
export const Skipped: StoryObj = {
  render: () => <Review question={choice} />,
  play: async ({ globals, canvasElement }) => {
    if (globals.kits === 'all') return;
    await press(canvasElement, 'Skip');
    await within(canvasElement).findByText('Skipped', { selector: '[data-result]' });
  },
};
export const External: StoryObj = { render: () => <Review question={choice} external="waiting" /> };
export const Multi: StoryObj = { render: () => <Review question={{
  kind: 'multi', question: 'Which documents should I attach?', options: [
    { id: 'invoice', label: 'Invoice', detail: 'Includes prices' }, { id: 'packing', label: 'Packing list' },
  ],
}} /> };
export const Text: StoryObj = { render: () => <Review question={{ kind: 'text', question: 'Who should sign for this?' }} /> };
export const Form: StoryObj = { render: () => <Review question={{ kind: 'form', question: 'Where should I send the crates?',
  fields: [{ id: 'port', type: 'select', label: 'Port', options: ['Bristol', 'Dover'], required: true },
    { id: 'date', type: 'date', label: 'Arrive by' }, { id: 'count', type: 'number', label: 'Crates' },
    { id: 'insured', type: 'switch', label: 'Insure the shipment' },
    { id: 'name', type: 'text', label: 'Recipient', required: true }] }} /> };

export const RequiredAnswer: StoryObj = {
  render: () => <Review question={{ kind: 'form', question: 'Who should receive the crates?',
    fields: [{ id: 'name', type: 'text', label: 'Recipient', required: true }] }} />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    if (globals.purpose === 'machine') {
      await expect(c.queryByRole('textbox', { name: 'Recipient' })).toBeNull();
      return;
    }
    const name = await c.findByRole('textbox', { name: 'Recipient' });
    name.focus();
    await userEvent.keyboard('   ');
    await press(canvasElement, 'Continue');
    await expect(await c.findByRole('alert')).toHaveTextContent('Check your answer and try again.');
    name.focus();
    await userEvent.keyboard('Ari');
    await press(canvasElement, 'Continue');
    await waitFor(() => expect(canvasElement.querySelector('.able-AgentQuestion')).toBeNull());
  },
};
