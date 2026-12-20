'use client';

import { useRef, useState } from 'react';
import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Button, Icon, Stack, Text, TextField } from '../../react';
import { AgentProvider, AgentTarget, createScriptedAgent, useAgent, useAgentActions, type AgentChange } from '../index';

export default { title: 'Agent/Journeys/Purchase order' };

const fields = [
  ['Customer', 'Trident Marine Services'], ['Address', '14 Wharf Street, Bristol'],
  ['Reference', 'PO-2291'], ['First line', '2 × bronze gate valve, DN15'],
  ['Second line', '4 × bronze gate valve, DN20'], ['Postcode', 'BS1 4DJ'],
] as const;

const changes: AgentChange[] = fields.map(([label, value], i) => ({
  id: String(i), target: 'draft/' + i, label, action: 'fill',
  before: { value: '', display: 'Empty' }, after: { value },
}));

function Form() {
  const { store, send, messages, changes: records, show, reject } = useAgent();
  const [notice, setNotice] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [, render] = useState(0);
  const draft = useRef(new Map<string, string>()).current;
  const read = (id: string) => ({ value: draft.get(id) ?? '' });
  function set(id: string, value: string) {
    draft.set(id, value);
    render(n => n + 1);
  }
  useAgentActions('draft', {
    read, check: () => undefined,
    apply: async c => {
      if (read(c.target).value !== c.before.value) throw Error('This field changed.');
      set(c.target, String(c.after.value));
    },
    undo: async c => set(c.target, String(c.before.value)),
  });
  const pending = [...records.values()].filter(r => r.status === 'applied' && !r.reviewed);
  return <Stack gap="lg" style={{ inlineSize: '32rem', maxInlineSize: '100%' }}>
    <Text as="h1" role="title1">New order</Text>
    <Button iconStart={<Icon name="attach" />} isDisabled={!!messages.length} onPress={() => {
      const file = new File(['Sample purchase order'], 'PO-2291.pdf', { type: 'application/pdf' });
      void send('Fill this order.', [{ id: 'scan', label: file.name, file }]);
    }}>Attach PO-2291.pdf</Button>
    {changes.map(c => {
      const record = store.target(c.target);
      return <AgentTarget id={c.target} label={c.label} key={c.id} marker="none">
        <TextField label={c.label} value={read(c.target).value} isReadOnly={submitted}
          description={record?.status === 'applied' ? 'Filled from PO-2291.pdf' :
            record?.status === 'suggested' ? c.reason ?? 'BS1 4D? The scan is unclear.' : undefined}
          onChange={value => {
            if (record?.status === 'suggested') reject(c.id);
            set(c.target, value);
          }} />
      </AgentTarget>;
    })}
    {notice && !!pending.length && <Button onPress={() => void show(pending[0]!.change.target)}>
      Check {pending.length} unchecked {pending.length === 1 ? 'field' : 'fields'}
    </Button>}
    <Button variant="solid" isDisabled={submitted || changes.some(c => !read(c.target).value)}
      onPress={() => pending.length ? setNotice(true) : setSubmitted(true)}>Submit</Button>
    <span role="status">{submitted && 'Order submitted'}</span>
  </Stack>;
}

function Sample() {
  const [adapter] = useState(() => createScriptedAgent([
    ...changes.slice(0, -1).map(change => ({ type: 'act' as const, change })),
    { type: 'propose', proposal: { id: 'postcode', risk: 'draft', finding: 'The scan is unclear.', changes: [changes.at(-1)!] } },
  ]));
  return <AgentProvider actions={{ fill: 'draft' }} adapter={adapter} now={adapter.now}><Form /></AgentProvider>;
}

export const FillOrder: StoryObj = {
  render: () => <Sample />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const attach = canvas.getByRole('button', { name: 'Attach PO-2291.pdf' });
    await userEvent.tab();
    await expect(attach).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    if (globals.purpose === 'machine') {
      await waitFor(() => expect(canvasElement.querySelectorAll('[data-agent-state=suggested]')).toHaveLength(6));
      return;
    }
    const marks = () => canvasElement.querySelectorAll('[data-agent-state=applied]');
    await waitFor(() => expect(marks()).toHaveLength(5));
    const postcode = canvas.getByRole('textbox', { name: 'Postcode' });
    postcode.focus();
    await userEvent.keyboard('BS1 4DJ');
    canvas.getByRole('textbox', { name: 'Customer' }).focus();
    for (let n = 4; n > 1; n--) {
      await userEvent.tab();
      await waitFor(() => expect(marks()).toHaveLength(n));
    }
    // Leave the second line unchecked by going straight from the first to Submit.
    if (!marks().length) throw Error('The last line needs review.');
    const submit = canvas.getByRole('button', { name: 'Submit' });
    submit.focus();
    await userEvent.keyboard('{Enter}');
    const check = await canvas.findByRole('button', { name: 'Check 1 unchecked field' });
    await userEvent.tab({ shift: true });
    await expect(check).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(canvas.getByRole('textbox', { name: 'Second line' })).toHaveFocus());
    await userEvent.tab();
    await expect(marks()).toHaveLength(0);
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    await expect(await canvas.findByText('Order submitted')).toBeVisible();
  },
};
