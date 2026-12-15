import { useEffect, useRef, useState } from 'react';
import {
  Badge, Breadcrumb, Breadcrumbs, Button, Icon, Link, ListBoxItem, Segment, SegmentedControl, Select, Switch, Text, TextArea, TextField, Toolbar,
} from '@able.online/design/react';
import { Collection, type Col } from '../ui/Collection';
import { PageHeader, Screen, RegionError, useTitle } from '../ui/Screen';
import { Panel, PanelSkeleton } from '../ui/bits';
import { useUnsavedGuard } from '../app/Shell';
import { useQueryParam } from '../app/router';
import { all, byId, done, save, update, useData } from '../app/store';
import { ago, number, plural } from '../data/format';
import type { Rule, RuleStep } from '../data/types';
import { NotFound } from './NotFound';

const enabled = (r: Rule) => <Badge tone={r.enabled ? 'success' : 'neutral'}>{r.enabled ? 'On' : 'Off'}</Badge>;

export function RulesPage() {
  useData();
  const columns: Col<Rule>[] = [
    { id: 'name', label: 'Rule', render: (r) => <strong className="ws-Name">{r.name}</strong>, sort: (r) => r.name },
    { id: 'state', label: 'State', render: enabled, ranked: true, sort: (r) => (r.enabled ? 0 : 1) },
    { id: 'trigger', label: 'Runs when', render: (r) => r.trigger, sort: (r) => r.trigger, from: 960 },
    { id: 'steps', label: 'Steps', render: (r) => number(r.steps.length), sort: (r) => r.steps.length, numeric: true, from: 1120 },
    { id: 'runs', label: 'Runs this month', render: (r) => number(r.runs), sort: (r) => r.runs, numeric: true },
    { id: 'updated', label: 'Edited', render: (r) => ago(r.updated), date: true, sort: (r) => r.updated, numeric: true, from: 800 },
  ];
  return (
    <Collection<Rule> id="rules" title="Rules" noun="rules" rows={all('rules')} columns={columns} defaultSort="-runs"
      filters={[{ key: 'state', label: 'State', options: [{ id: 'on', label: 'On', test: (r) => r.enabled }, { id: 'off', label: 'Off', test: (r) => !r.enabled }] }]}
      search={(r) => `${r.name} ${r.description} ${r.trigger}`} searchLabel="Search rules" href={(r) => `/rules/${r.id}`}
      item={(r) => ({ title: r.name, detail: r.trigger, end: enabled(r) })}
      empty={{ icon: 'bolt', title: 'No rules yet', body: 'Rules do the routine work: hold an order, split a delivery, write to a supplier.' }} />
  );
}

const FIELDS: Record<RuleStep['kind'], string[]> = {
  condition: ['Customer balance', 'Order total', 'Service', 'Lines short', 'Customer allows part shipments', 'Destination', 'Days late', 'Return value'],
  action: ['Put the order on hold', 'Assign to', 'Set pick priority', 'Split the order', 'Email the customer', 'Create a task', 'Email the supplier', 'Ask for approval'],
};
const OPERATORS = ['is', 'is not', 'is more than', 'is less than', 'is at least'];
const TRIGGERS = ['Order is placed', 'Order is confirmed', 'Stock is reserved', 'Purchase order is late', 'Return is inspected'];

export function RuleEditor({ id }: { id: string }) {
  useData();
  const rule = byId('rules', id);
  useTitle(rule?.name ?? 'Rule not found', 'Rules');
  if (!rule) return <NotFound what={`rule ${id}`} back={{ href: '/rules', label: 'All rules' }} />;
  return <Editor key={id} rule={rule} />;
}

type SaveState = 'saved' | 'editing' | 'saving' | 'failed' | 'queued';
type Draft = Pick<Rule, 'name' | 'description' | 'trigger' | 'match' | 'steps'>;

function Editor({ rule }: { rule: Rule }) {
  const [draft, setDraft] = useState<Draft>({ name: rule.name, description: rule.description, trigger: rule.trigger, match: rule.match, steps: rule.steps });
  const [past, setPast] = useState<Draft[]>([]);
  const [future, setFuture] = useState<Draft[]>([]);
  const [state, setState] = useState<SaveState>('saved');
  const [stepId, setStep] = useQueryParam('step');
  const canvas = useRef<HTMLOListElement>(null);
  const latest = useRef(draft);
  latest.current = draft;
  const lastEdit = useRef({ key: '', at: 0 });
  useUnsavedGuard(state === 'editing' || state === 'saving' || state === 'failed');

  // Typing in one field is one step of undo; everything else is its own.
  const change = (patch: Partial<Draft>, key = '') => {
    const now = performance.now();
    if (!key || key !== lastEdit.current.key || now - lastEdit.current.at > 1500) setPast([...past.slice(-49), draft]);
    lastEdit.current = { key, at: now };
    setFuture([]);
    setDraft({ ...draft, ...patch });
    setState('editing');
  };
  const persist = async () => {
    const sent = latest.current;
    setState('saving');
    try {
      const { queued } = await save(`Changes to “${sent.name}”`, () => update('rules', [rule.id], sent));
      if (latest.current === sent) setState(queued ? 'queued' : 'saved');
    } catch {
      setState('failed');
    }
  };
  useEffect(() => {
    if (state !== 'editing') return;
    const timer = setTimeout(() => void persist(), 900);
    return () => clearTimeout(timer);
  });
  const undo = () => { const last = past.at(-1); if (!last) return; setPast(past.slice(0, -1)); setFuture([draft, ...future]); setDraft(last); setState('editing'); };
  const redo = () => { const [first, ...rest] = future; if (!first) return; setFuture(rest); setPast([...past, draft]); setDraft(first); setState('editing'); };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'z' || /^(input|textarea)$/i.test((event.target as HTMLElement).tagName)) return;
      event.preventDefault();
      if (event.shiftKey) redo(); else undo();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  const step = draft.steps.find((s) => s.id === stepId);
  const setStepValue = (patch: Partial<RuleStep>, key = '') => change({ steps: draft.steps.map((s) => (s.id === stepId ? { ...s, ...patch } : s)) }, key && `${stepId}.${key}`);
  const focusStep = (id: string) => requestAnimationFrame(() => canvas.current?.querySelector<HTMLElement>(`[data-step="${id}"]`)?.focus());
  const insert = (kind: RuleStep['kind']) => {
    const id = `${rule.id}-${Math.max(0, ...draft.steps.map((s) => Number(s.id.split('-').at(-1)))) + 1}`;
    const fresh: RuleStep = kind === 'condition' ? { id, kind, field: 'Order total', operator: 'is more than', value: '€100' } : { id, kind, field: 'Assign to', value: 'Order desk' };
    const conditions = draft.steps.filter((s) => s.kind === 'condition');
    const actions = draft.steps.filter((s) => s.kind === 'action');
    change({ steps: kind === 'condition' ? [...conditions, fresh, ...actions] : [...conditions, ...actions, fresh] });
    setStep(id);
    focusStep(id);
  };
  const move = (delta: number) => {
    const group = draft.steps.filter((s) => s.kind === step!.kind);
    const other = draft.steps.filter((s) => s.kind !== step!.kind);
    const from = group.indexOf(step!);
    group.splice(from + delta, 0, group.splice(from, 1)[0]!);
    change({ steps: step!.kind === 'condition' ? [...group, ...other] : [...other, ...group] });
  };
  const remove = () => {
    const index = draft.steps.indexOf(step!);
    const steps = draft.steps.filter((s) => s !== step);
    change({ steps });
    const next = steps[index] ?? steps[index - 1];
    setStep(next?.id ?? null);
    if (next) focusStep(next.id);
  };
  const siblings = step ? draft.steps.filter((s) => s.kind === step.kind) : [];
  const label: Record<SaveState, string> = { saved: 'All changes saved', editing: 'Unsaved changes', saving: 'Saving…', failed: 'Not saved', queued: 'Saved on this device' };

  const renderStep = (s: RuleStep, i: number) => (
    <li key={s.id}>
      <button type="button" className="ws-Block" data-step={s.id} data-kind={s.kind} aria-pressed={s.id === stepId} onClick={() => setStep(s.id === stepId ? null : s.id)}>
        <span className="ws-Block-kind">{s.kind === 'condition' ? (i === 0 ? 'If' : draft.match === 'all' ? 'And' : 'Or') : i === 0 ? 'Then' : 'And'}</span>
        <span className="ws-Block-text">{s.field} {s.operator && <span className="ws-Block-op">{s.operator} </span>}<strong>{s.value || 'not set'}</strong></span>
      </button>
    </li>
  );

  return (
    <Screen id={`rule-${rule.id}`} what="this rule" skeleton={<div className="ws-Split"><PanelSkeleton label="rule" lines={6} /><PanelSkeleton label="inspector" lines={4} /></div>} header={
      <PageHeader breadcrumbs={<Breadcrumbs><Breadcrumb><Link href="/rules">Rules</Link></Breadcrumb><Breadcrumb><Link>{draft.name || 'Untitled rule'}</Link></Breadcrumb></Breadcrumbs>}
        title={draft.name || 'Untitled rule'} meta={`Ran ${plural(rule.runs, 'time')} this month`}
        actions={
          <>
            <span className="ws-SaveState" role="status" data-state={state}>{state === 'failed' ? <Icon name="danger" /> : state === 'saved' ? <Icon name="check" /> : <Icon name="clock" />}{label[state]}</span>
            {state === 'failed' && <Button variant="solid" onPress={() => void persist()}>Save again</Button>}
            <Switch isSelected={rule.enabled} onChange={(on) => done(on ? 'Rule turned on' : 'Rule turned off', update('rules', [rule.id], { enabled: on }))}>{rule.enabled ? 'On' : 'Off'}</Switch>
          </>
        } />
    }>
      {(screen) => (
        <div className="ws-Split ws-Editor">
          <div className="ws-Canvas">
            <Toolbar aria-label="Edit">
              <Button variant="ghost" iconStart={<Icon name="return" />} isDisabled={!past.length} onPress={undo}>Undo</Button>
              <Button variant="ghost" iconStart={<Icon name="return" style={{ scale: '-1 1' }} />} isDisabled={!future.length} onPress={redo}>Redo</Button>
              <Button variant="ghost" iconStart={<Icon name="add" />} onPress={() => insert('condition')}>Condition</Button>
              <Button variant="ghost" iconStart={<Icon name="add" />} onPress={() => insert('action')}>Action</Button>
            </Toolbar>
            <div className="ws-Flow">
              <button type="button" className="ws-Block" data-kind="trigger" aria-pressed={!step} onClick={() => setStep(null)}>
                <span className="ws-Block-kind">When</span><span className="ws-Block-text"><strong>{draft.trigger}</strong></span>
              </button>
              <ol ref={canvas} aria-label="Steps" className="ws-Flow-steps">
                {draft.steps.filter((s) => s.kind === 'condition').map(renderStep)}
                {draft.steps.filter((s) => s.kind === 'action').map(renderStep)}
              </ol>
              {!draft.steps.some((s) => s.kind === 'action') && <Text role="callout" tone="secondary">This rule does nothing yet. Add an action.</Text>}
            </div>
          </div>
          <aside className="ws-Aside" aria-label="Inspector">
            {step ? (
              <Panel title={step.kind === 'condition' ? 'Condition' : 'Action'}>
                <div className="ws-Stack">
                  <Select label={step.kind === 'condition' ? 'Compare' : 'Do this'} selectedKey={step.field} onSelectionChange={(key) => setStepValue({ field: String(key) })}>
                    {FIELDS[step.kind].map((f) => <ListBoxItem key={f} id={f}>{f}</ListBoxItem>)}
                  </Select>
                  {step.kind === 'condition' && (
                    <Select label="How" selectedKey={step.operator ?? 'is'} onSelectionChange={(key) => setStepValue({ operator: String(key) })}>
                      {OPERATORS.map((o) => <ListBoxItem key={o} id={o}>{o}</ListBoxItem>)}
                    </Select>
                  )}
                  <TextField label={step.kind === 'condition' ? 'With' : 'Detail'} value={step.value} onChange={(value) => setStepValue({ value }, 'value')} isInvalid={!step.value.trim()} errorMessage="Fill this in, or the step is ignored." validationBehavior="aria" />
                  <div className="ws-Actions">
                    <Button iconOnly aria-label="Move up" isDisabled={siblings[0] === step} onPress={() => move(-1)}><Icon name="chevron-up" /></Button>
                    <Button iconOnly aria-label="Move down" isDisabled={siblings.at(-1) === step} onPress={() => move(1)}><Icon name="chevron-down" /></Button>
                    <Button tone="danger" iconStart={<Icon name="trash" />} onPress={remove}>Remove</Button>
                  </div>
                </div>
              </Panel>
            ) : (
              <Panel title="Rule">
                {screen.partial ? <RegionError what="rule details" onRetry={screen.retry} /> : (
                  <div className="ws-Stack">
                    <TextField label="Name" value={draft.name} onChange={(name) => change({ name }, 'name')} isInvalid={!draft.name.trim()} errorMessage="Give the rule a name people will recognise." validationBehavior="aria" />
                    <TextArea label="What it is for" value={draft.description} onChange={(description) => change({ description }, 'description')} minRows={2} />
                    <Select label="Runs when" selectedKey={draft.trigger} onSelectionChange={(key) => change({ trigger: String(key) })}>
                      {TRIGGERS.map((t) => <ListBoxItem key={t} id={t}>{t}</ListBoxItem>)}
                    </Select>
                    <div className="ws-Field">
                      <span id="match-label" className="able-Field-label">Conditions to meet</span>
                      <SegmentedControl aria-labelledby="match-label" value={draft.match} onChange={(value) => change({ match: value as Rule['match'] })} fullWidth>
                        <Segment value="all">All</Segment><Segment value="any">Any</Segment>
                      </SegmentedControl>
                    </div>
                  </div>
                )}
              </Panel>
            )}
          </aside>
        </div>
      )}
    </Screen>
  );
}

