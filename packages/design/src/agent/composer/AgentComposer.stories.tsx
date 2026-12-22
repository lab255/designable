'use client';

import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { AgentComposer, AgentThread } from '../index';
import { Review } from '../thread/__fixtures__/Review';
import { Conversation, context, prompts } from '../thread/__fixtures__/Conversation';

export default { title: 'Agent/AgentComposer', component: AgentComposer };
export const Default: StoryObj = {
  render: () => <Conversation><AgentComposer context={context} input="text" /></Conversation>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    c.getByRole('textbox').focus();
    await userEvent.keyboard('{Backspace}');
    const row = c.getByRole('row', { name: /Late orders/ });
    await expect(row).toHaveFocus();
    await userEvent.keyboard('{Backspace}');
    await waitFor(() => expect(row).not.toBeInTheDocument());
  },
};
export const QueueAndStop: StoryObj = {
  render: () => <Conversation><AgentThread style={{ blockSize: '23rem' }} /><AgentComposer input="text" /></Conversation>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    const field = c.getByRole('textbox');
    field.focus();
    await userEvent.keyboard('Check{Shift>}{Enter}{/Shift}orders{Enter}');
    await c.findByRole('button', { name: 'Stop' });
    await userEvent.keyboard('Next?{Enter}');
    await c.findByRole('button', { name: 'Cancel' });
    await userEvent.keyboard('{Escape}');
    await c.findByText('Stopped', { selector: '.able-AgentMessage-note' });
    await c.findByText('The next collection is at 16:30.');
    await expect(field).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}');
    await expect(field).toHaveValue('Next?');
  },
};
export const Uploads: StoryObj = {
  render: () => <Conversation><AgentComposer accept=".pdf" prompts={prompts} upload={async (file, { onProgress, signal }) => {
    if (file.name.startsWith('PO')) throw new Error('Connection lost.');
    onProgress(45);
    await new Promise<void>(resolve => signal.addEventListener('abort', () => resolve()));
  }} /></Conversation>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    if (globals.purpose === 'machine') {
      await expect(c.queryByRole('textbox')).toBeNull();
      return;
    }
    const file = canvasElement.querySelector<HTMLInputElement>('input[type=file]')!;
    await userEvent.upload(file, ['PO-2291.pdf', 'Manifest.pdf'].map(name => new File(['paper'], name, { type: 'application/pdf' })));
    await c.findByRole('progressbar');
    const retry = await c.findByRole('button', { name: /Retry upload/ });
    retry.focus();
    await userEvent.keyboard('{Enter}');
    await expect(c.getByRole('button', { name: 'Send' })).toBeDisabled();
  },
};
export const PromptsOnly: StoryObj = {
  render: () => <Conversation><AgentComposer input="prompts" prompts={prompts} /></Conversation>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    c.getByRole('button', { name: prompts[0] }).focus();
    await userEvent.keyboard('{Enter}');
    await c.findByRole('button', { name: 'Stop' });
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(c.queryByRole('button', { name: 'Stop' })).toBeNull());
  },
};

export const TextAnswer: StoryObj = {
  render: () => <Review question={{ kind: 'text', question: 'Who will sign for the crates?' }} />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all' || globals.purpose === 'machine') return;
    const c = within(canvasElement);
    (await c.findByRole('textbox', { name: 'Who will sign for the crates?' })).focus();
    await expect(c.getByRole('button', { name: 'Stop' })).toBeEnabled();
    await userEvent.keyboard('Ari');
    await userEvent.click(c.getByRole('button', { name: 'Send' }));
    await c.findByText('Ari', { selector: '[data-result]' });
  },
};
export const Redirect: StoryObj = {
  render: () => <Review />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    await c.findByRole('button', { name: 'Approve' });
    c.getByRole('textbox').focus();
    await userEvent.keyboard('Keep it in Rotterdam.{Escape}');
    await expect(c.getByRole('button', { name: 'Approve' })).toBeVisible();
    await userEvent.click(c.getByRole('button', { name: 'Send' }));
    await c.findByText(/Denied: Keep it in Rotterdam/);
    await expect(canvasElement.querySelector('[data-writes]')).toHaveTextContent('0');
  },
};
export const External: StoryObj = {
  render: () => <Review external="waiting" />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    (await c.findByRole('radio', { name: 'Assistant' })).focus();
    await userEvent.keyboard('{ArrowRight}');
    await c.findByText('Driven from Claude Desktop');
    await expect(c.queryByRole('textbox', { name: 'Message Assistant' })).toBeNull();
  },
};
