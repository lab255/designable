'use client';

import { useEffect, useRef, useState } from 'react';
import { expect, userEvent, waitFor } from 'storybook/test';
import { Button, Inline, Stack, Text, TextField, TextMorph } from '../../react';
import { AgentProvider, AgentPane, AgentTarget, createScriptedAgent, useAgent, useAgentScope, type AgentTool } from '../index';
import { call, frames, keyboard, layout, ledger, pane, Stage, turn, useFrame, type Story } from './__fixtures__/stage';

export default { title: 'Agent/Journeys/Purchase order', globals: { purpose: 'product', language: 'friendly' } };
const prompt = 'Fill this in from the PO.';
const fields = [
  ['Customer', 'Trident Marine Services'], ['Street and number', '14 Wharf Street'], ['Town or city', 'Bristol'],
  ['Country', 'United Kingdom'], ["Customer’s reference", 'PO-2291'], ['First line', '2 × Bronze gate valve, DN15'],
  ['Second line', '4 × Bronze gate valve, DN20'], ['Postcode', ''],
] as const;
const reference = 'draft/4';
const postcode = 'draft/7';
const context = [{ id: 'new', label: 'New order' }, { id: 'scan', label: 'PO-2291.pdf',
  file: new File(['Sample purchase order'], 'PO-2291.pdf', { type: 'application/pdf' }) }];

function setup(live: boolean) {
  const data = ledger();
  const input = fields.slice(0,7).map(([,v]) => v);
  const adapter = createScriptedAgent([
    { type: 'note', text: 'Reading PO-2291.pdf…' }, { wait: 1300 },
    { type: 'call.start', id: 'fill', tool: 'fill_order_form', executes: 'app' },
    ...input.flatMap((v,i) => [{ type: 'call.input' as const, id: 'fill', fragment: (i ? ',' : '[') + JSON.stringify(v) + (i === input.length - 1 ? ']' : '') }, { wait: 550 }]),
    { type: 'call.ready', id: 'fill', input }, turn,
    { type: 'text', delta: "I filled seven fields from PO-2291.pdf. One I couldn't read." }, { wait: 1100 },
    ...call('ask','ask_user',{ kind: 'choice', question: 'Is the postcode BS1 4DJ?', target: postcode,
      context: 'The last letter is smudged on the scan.', options: ['BS1 4DJ','BS1 4DU'].map(id => ({ id, label: id })) }), turn,
  ], { realtime: live, onRespond: ([r]) => r?.id === 'ask' ? [{ type: 'text', delta: r.output ?
    'Thanks. The order is ready to check.' : 'Please check the postcode before submitting.' }] : undefined });
  const tool: AgentTool<string[]> = {
    name: 'fill_order_form', title: 'Fill order form', description: 'Fill the unsaved draft.', effect: 'write', risk: 'draft',
    input: { type: 'array', items: { type: 'string' }, minItems: 7, maxItems: 7 },
    targets: values => Array.isArray(values) ? values.map((_,i) => 'draft/' + i) : [],
    preview: values => values.map((value,i) => {
      const target = 'draft/' + i;
      return { id: target, target, label: fields[i]![0], before: data.read(target), after: { value } };
    }),
    async run(_, { changes }) { data.commit(changes); return changes.length + ' fields filled'; },
  };
  return { data, adapter, tool };
}
function Form({ frame, typing, sample }: { frame: number; typing: boolean; sample: ReturnType<typeof setup> }) {
  const { data, adapter } = sample;
  const a = useAgent();
  const [submitted, submit] = useState(false);
  const [, render] = useState(0);
  const index = useRef(0);
  const release = useRef<(() => void) | undefined>(undefined);
  useAgentScope('draft', { read: data.read });
  function set(id: string, value: string) { data.values.set(id, value); render(n => n + 1); }
  const answer = a.calls.find(c => c.tool === 'ask_user')?.output;
  useEffect(() => { if (typeof answer === 'string' && !data.read(postcode).value) set(postcode, answer); }, [answer, data]);
  const root = useFrame(frame, adapter.advance, n => {
    if (n === 2) {
      if (typing) {
        root.current?.querySelector<HTMLInputElement>('[data-agent-target="draft/4"] input')?.focus();
        set(reference, 'PO-781');
      }
      void a.send(prompt, context);
      adapter.advance(3900);
    }
    if (n === 3) adapter.advance(2300);
    if (n === 4 && !typing) { set(postcode, 'BS1 4DJ'); a.answerTarget(postcode, 'BS1 4DJ'); }
    if (n === 5 && !typing) submit(true);
    // Keep focus on the reference while its alternative is shown.
  }, n => n === 3 ? 2 : 0);
  const filled = [...a.marks].filter(([,m]) => m.state === 'changed');
  return <div style={layout} ref={root} data-stage="">
    <Stack as="main" gap="lg">
      <Text as="h1" role="title1">New order</Text>
      <h2 className="able-visually-hidden">Delivery and line items</h2>
      {fields.map(([label],i) => {
        const id = 'draft/' + i;
        return <AgentTarget key={id} id={id} label={label}>
          <TextField label={label} value={data.read(id).value} isReadOnly={submitted}
            onChange={v => set(id, v)} onFocus={() => { release.current = a.claim(id); }}
            onBlur={() => { release.current?.(); a.answerTarget(id, data.read(id).value); }} />
        </AgentTarget>;
      })}
      <Inline>
        <Button variant="solid" isDisabled={submitted || fields.some((_,i) => !data.read('draft/' + i).value)}
          onPress={() => submit(true)}>Create order</Button>
        <TextMorph role="status" reserve={['Order created','Unsaved changes']}>{submitted ? 'Order created' : data.values.size ? 'Unsaved changes' : ''}</TextMorph>
        <Button variant="link" style={{ visibility: !submitted && filled.length ? 'visible' : 'hidden' }}
          isDisabled={submitted || !filled.length} onPress={() => void a.show(filled[index.current++ % filled.length]![0])}>
          {filled.length} fields filled by Assistant</Button>
      </Inline>
    </Stack>
    <div style={pane}><AgentPane defaultOpen placement="dock" prompts={[prompt]} composer={{ context }} /></div>
  </div>;
}
function Sample({ frame, live, typing }: { frame: number; live: boolean; typing: boolean }) {
  const [sample] = useState(() => setup(live));
  return <AgentProvider adapter={sample.adapter} tools={[sample.tool]}><Form {...{ frame, typing, sample }} /></AgentProvider>;
}
function story(typing: boolean): Story {
  return {
    ...frames(...(typing ? [1,2,6] : [1,2,3,4,5])),
    render: ({ frame }) => <Stage frame={frame}>{live => <Sample {...{ frame, live, typing }} />}</Stage>,
    play: async ({ canvasElement, globals, args }) => {
      if (globals.kits === 'all' || args.frame) return;
      const { press, body, advance } = keyboard(canvasElement);
      await press(prompt);
      if (typing) {
        const ref = body.getByRole('textbox', { name: /reference/ });
        ref.focus();
        await userEvent.keyboard('PO-781');
        await advance(7);
        await expect(ref).toHaveValue('PO-781');
        await expect(ref.closest('[data-agent-target]')).toHaveAttribute('data-agent-state', 'proposed');
        await userEvent.keyboard('{Escape}');
        await expect(ref).toHaveFocus();
        await expect(ref).toHaveValue('PO-781');
        return;
      }
      await advance(8);
      await body.findAllByRole('button', { name: 'BS1 4DJ' });
      const field = body.getByRole('textbox', { name: 'Postcode' });
      field.focus();
      await expect(field).toHaveFocus();
      await userEvent.keyboard('BS1 4DJ{Tab}');
      await waitFor(() => expect(body.queryByRole('button', { name: 'BS1 4DJ' })).toBeNull());
      await press('Create order');
      await expect(field).toHaveAttribute('readonly');
      await expect(field).toHaveValue('BS1 4DJ');
    },
  };
}
export const FillOrder = story(false);
export const TypingDuringFill = story(true);
