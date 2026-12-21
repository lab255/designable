'use client';

import { useState } from 'react';
import { expect, userEvent, waitFor } from 'storybook/test';
import { Button, Icon, Inline, MessagesProvider, Segment, SegmentedControl, Stack, Surface, Text, TextMorph } from '../../react';
import { AgentLauncher, AgentPane, AgentProvider, AgentTarget, SuggestedPrompts, createScriptedAgent,
  useAgent, useAgentScope, type AgentTool } from '../index';
import { call, frames, keyboard, ledger, Stage, turn, useFrame, type Story } from './__fixtures__/stage';

export default { title: 'Agent/Journeys/Guidance' };
const pricing = 'Which plan fits a team of 12?';
const door = 'Which door is mine?';
const signup = 'OK, sign me up.';
const prices = (year: boolean) => ({
  'pricing/period': year ? 'Yearly' : 'Monthly',
  'pricing/studioPrice': year ? '€120 a year' : '€12 a month',
  'pricing/teamPrice': year ? '€360 a year' : '€36 a month',
});
function setup(live: boolean) {
  const data = ledger(prices(false));
  const tool: AgentTool = {
    name: 'billing', title: 'Switch to yearly', description: 'Change the displayed prices.', effect: 'write', risk: 'view',
    input: { type: 'object', properties: {} },
    preview: () => Object.entries(prices(true)).map(([target,value]) => ({ id: target, target,
      label: target.endsWith('period') ? 'Billing' : target.includes('team') ? 'Team' : 'Studio',
      before: data.read(target), after: { value } })),
    async run(_, { changes }) { data.commit(changes); return 'Switched to yearly'; },
    async undo(_, { changes }) { data.commit(changes, true); },
  };
  const adapter = createScriptedAgent(({ text }) => /sign/i.test(text) ? [
    { wait: 900 }, { type: 'text', delta: "**Choose Team** is on the page whenever you're ready." },
    { type: 'source', source: { id: 'choose', kind: 'page', title: 'Choose Team', target: 'pricing/choose' } },
  ] : [
    { wait: 1200 }, { type: 'text', delta: 'Team. Studio stops at five people. ' }, { wait: 1200 },
    { type: 'text', delta: 'Team covers up to twenty.' },
    { type: 'source', source: { id: 'team', kind: 'page', title: 'Team', target: 'pricing/team' } },
    { wait: 1800 }, ...call('compare', 'present_options', { title: 'Monthly or yearly?', recommended: 'year',
      options: [{ id: 'year', label: 'Yearly', summary: 'Saves €72 over twelve monthly payments.', calls: [{ tool: 'billing', input: {} }] }] }, 1800), turn,
  ], { realtime: live });
  return { data, tool, adapter };
}

function Plans({ frame, sample: { data, adapter } }: { frame: number; sample: ReturnType<typeof setup> }) {
  const a = useAgent();
  const [open, setOpen] = useState(false);
  const [, paint] = useState(0);
  const [chosen, choose] = useState('');
  useAgentScope('pricing', { read: data.read });
  const root = useFrame(frame, adapter.advance, n => {
    if (n === 2) { setOpen(true); void a.send(pricing); adapter.advance(2600); }
    if (n === 3) adapter.advance(4000);
    if (n === 4) void a.applyOption('compare','year');
    if (n === 5) { void a.send(signup); adapter.advance(1000); }
  });
  return <div ref={root} data-stage="">
    <Stack as="main" gap="xl" style={{ inlineSize: '44rem', maxInlineSize: '100%' }}>
      <Text as="h1" role="display3">Plans for your team</Text>
      <AgentTarget label="Billing" id="pricing/period" badge="none" style={{ inlineSize: 'fit-content' }}>
        {ghost => <SegmentedControl aria-label="Billing" ghostValue={ghost} value={data.read('pricing/period').value} onChange={v => {
          for (const [key, value] of Object.entries(prices(v === 'Yearly'))) data.values.set(key, value);
          a.refresh(); paint(i => i + 1);
        }}><Segment value="Monthly">Monthly</Segment><Segment value="Yearly">Yearly</Segment></SegmentedControl>}
      </AgentTarget>
      <div style={{ display: 'grid', gap: 'var(--able-space-lg)', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,16rem),1fr))' }}>
        {['Studio','Team'].map(name => {
          const key = 'pricing/' + name.toLowerCase();
          const team = name === 'Team';
          return <AgentTarget key={key} id={key} label={name}>
            <Surface><Stack gap="lg">
              <Text as="h2" role="title2">{name}</Text>
              <Text role="title1" numeric><AgentTarget as="span" badge="none" id={key + 'Price'} label={name + ' price'}
                style={{ inlineSize: '100%' }}>
                {ghost => <TextMorph reserve={team ? ['€36 a month','€360 a year'] : ['€12 a month','€120 a year']}>
                  {ghost ?? data.read(key + 'Price').value}
                </TextMorph>}
              </AgentTarget></Text>
              <Text>{team ? 'Up to twenty people' : 'Up to five people'}</Text>
              <AgentTarget id={team ? 'pricing/choose' : 'pricing/start'} label={'Choose ' + name}>
                <Button variant="outline" onPress={() => choose(name)}>Choose {name}</Button>
              </AgentTarget>
            </Stack></Surface>
          </AgentTarget>;
        })}
      </div>
      <span role="status">{chosen && chosen + ' selected'}</span>
    </Stack>
    <AgentLauncher label="Ask about plans" style={{ position: 'fixed', insetInlineEnd: 'var(--able-space-md)', insetBlockEnd: 'var(--able-space-md)' }} />
    <AgentPane placement="concierge" isOpen={open} onOpenChange={setOpen} prompts={[pricing]} />
  </div>;
}
function Concierge({ frame, live }: { frame: number; live: boolean }) {
  const [sample] = useState(() => setup(live));
  return <MessagesProvider messages={{ agentPreview: { apply: () => 'Switch to yearly', dismiss: 'Keep monthly', current: 'Monthly' } }}>
    <AgentProvider adapter={sample.adapter} tools={[sample.tool]} defaultMode="ask"><Plans {...{ frame, sample }} /></AgentProvider>
  </MessagesProvider>;
}
export const PricingConcierge: Story = {
  globals: { purpose: 'marketing', language: 'friendly' }, ...frames(1,2,3,4,5),
  render: ({ frame }) => <Stage frame={frame}>{live => <Concierge {...{ live, frame }} />}</Stage>,
  play: async ({ canvasElement, args, globals }) => {
    if (args.frame || globals.kits === 'all') return;
    const { press, advance, body } = keyboard(canvasElement);
    await press('Ask about plans');
    await press(pricing);
    await advance(7);
    await waitFor(() => expect(body.getAllByRole('radio', { name: 'Yearly' })).toHaveLength(2), { timeout: 3500 });
    const radios = body.getAllByRole('radio', { name: 'Yearly' });
    await expect(radios[0]).not.toBeChecked();
    radios[1]!.focus();
    await userEvent.keyboard('{ArrowLeft}{ArrowRight}');
    await press('Switch to yearly');
    await expect(radios[0]).toBeChecked();
    body.getByRole('textbox', { name: 'Message Assistant' }).focus();
    await userEvent.keyboard(signup + '{Enter}');
    await advance();
    await body.findByText(/whenever you/);
    await press('Close assistant');
    await expect(body.getByRole('button', { name: 'Choose Team' }).closest('[data-agent-target]'))
      .toHaveAttribute('data-agent-state', 'evidence');
  },
};

function MapHelp({ frame, advance }: { frame: number; advance: (ms: number) => void }) {
  const a = useAgent();
  const [help, setHelp] = useState(true);
  function back() { a.newConversation(); setHelp(false); }
  const root = useFrame(frame, advance, n => {
    if (n === 2) { void a.send(door); advance(6500); }
    if (n === 3) back();
    if (n === 4) setHelp(true);
  });
  const signedIn = frame !== 4;
  const answer = a.messages.filter(m => m.role === 'agent').at(-1)?.text;
  return <div data-stage="" ref={root}>
    <Stack as="main" gap="lg" style={{ inlineSize: '30rem', marginInline: 'auto', maxInlineSize: '100%' }}>
      <Text as="h1" role="title1">{help ? 'Need a hand?' : 'Collect your parcel'}</Text>
      <div style={{ visibility: help ? 'visible' : 'hidden',
        minBlockSize: 'calc(2 * max(var(--able-hit-target), var(--able-control-height-regular)) + var(--able-space-control))' }}>
        <SuggestedPrompts prompts={signedIn ? [door] : ["My code doesn't work"]} /></div>
      <span role="status" style={{ minBlockSize: '5lh' }}>{answer}</span>
      <div role="group" aria-label="Bank B door map" style={{ visibility: signedIn ? 'visible' : 'hidden', display: 'grid', gap: 'var(--able-space-sm)', gridTemplateColumns: 'repeat(3,minmax(0,1fr))' }}>
        {Array.from({ length: 15 }, (_,i) => <AgentTarget key={i} id={'locker/B' + (i+1)} badge="none" label={'B' + (i+1)}>
          <Surface padding="sm"><Inline justify="between"><Text role="headline">B{i+1}</Text>
            {i === 11 && <Icon name="package" label="Parcel" />}</Inline></Surface>
        </AgentTarget>)}
      </div>
      <Button onPress={() => help ? back() : setHelp(true)}><TextMorph reserve={['Back','Help']}>{help ? 'Back' : 'Help'}</TextMorph></Button>
    </Stack>
  </div>;
}
function Kiosk({ live, frame }: { live: boolean; frame: number }) {
  const [adapter] = useState(() => createScriptedAgent(({ text }) => text === door && frame !== 4 ? [
    { wait: 1500 }, { type: 'text', delta: 'B12 is yours. ' }, { wait: 1500 },
    { type: 'source', source: { id: 'door', kind: 'record', title: 'B12', target: 'locker/B12' } },
    { type: 'text', delta: 'Look for the parcel symbol on the right, ' }, { wait: 3000 }, { type: 'text', delta: 'four doors down.' },
  ] : [{ type: 'text', delta: 'Check the six digits in your collection message.' }], { realtime: live }));
  return <AgentProvider adapter={adapter} modes={['ask']}><MapHelp frame={frame} advance={adapter.advance} /></AgentProvider>;
}
export const KioskHelp: Story = {
  globals: { purpose: 'machine', language: 'friendly' }, ...frames(1,2,3,4),
  render: ({ frame }) => <Stage frame={frame}>{live => <Kiosk {...{ frame, live }} />}</Stage>,
  play: async ({ canvasElement, args, globals }) => {
    if (args.frame || globals.kits === 'all') return;
    const { press, advance, body } = keyboard(canvasElement);
    await press(door);
    await advance(7);
    await body.findByText(/B12 is yours/);
    await expect(canvasElement.querySelector('[data-agent-state=evidence]')).toHaveTextContent('B12');
    await press('Back');
    await expect(canvasElement.querySelector('[data-agent-state=evidence]')).toBeNull();
  },
};
