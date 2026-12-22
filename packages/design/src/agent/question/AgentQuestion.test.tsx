// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { userEvent } from 'storybook/test';
import { afterEach, expect, it, vi } from 'vitest';
import { AgentProvider } from '../core/AgentProvider';
import type { AgentCallRecord } from '../core/types';
import { AgentQuestion } from './AgentQuestion';

afterEach(cleanup);

const call: AgentCallRecord = {
  id: 'question', sessionId: 'dispatch', turnId: 'turn', status: 'awaiting',
  executes: 'app', tool: 'ask_user', risk: 'view', source: { kind: 'app' },
  changes: [], startedAt: 0, input: {
    kind: 'form', question: 'Who should receive the crates?',
    fields: [{ id: 'name', type: 'text', label: 'Recipient', required: true }],
  },
};

it.each(['Enter', 'button'])('submits the question once by %s with an external submit button', async method => {
  const onAnswer = vi.fn();
  const view = render(<AgentProvider><AgentQuestion call={call} onAnswer={onAnswer} /></AgentProvider>);
  const input = view.getByRole('textbox', { name: /Recipient/ }) as HTMLInputElement;
  const submit = view.getByRole('button', { name: 'Continue' }) as HTMLButtonElement;
  expect(input.form).toBeTruthy();
  expect(submit.closest('form')).toBeNull();
  expect(submit.getAttribute('form')).toBe(input.form!.id);
  expect(submit.form).toBe(input.form);
  expect(submit.dataset.size).toBe('small');
  await userEvent.type(input, 'Ari');
  if (method === 'Enter') await userEvent.keyboard('{Enter}');
  else await userEvent.click(submit);
  expect(onAnswer).toHaveBeenCalledExactlyOnceWith({ name: 'Ari' });
});

it('keeps Continue with Skip when an external caller allows another answer', () => {
  const multi = { ...call, caller: { name: 'Dispatch', via: 'mcp' as const }, input: {
    kind: 'multi', question: 'Which documents?', options: [{ id: 'packing', label: 'Packing list' }],
  } };
  const view = render(<AgentProvider><AgentQuestion call={multi} /></AgentProvider>);
  const next = view.getByRole('button', { name: 'Continue' });
  expect(view.getByRole('textbox')).toBeTruthy();
  expect(next.dataset.size).toBe('small');
  const actions = view.getByRole('button', { name: 'Skip' }).closest('.able-AgentDock-actions');
  expect(actions?.contains(next)).toBe(true);
});
