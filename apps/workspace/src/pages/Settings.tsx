import { useState, type ReactNode } from 'react';
import {
  AlertDialog, Banner, Button, Checkbox, Dialog, Form, FormSection, Heading, ListBoxItem, NumberField, Radio, RadioGroup, Segment, SegmentedControl, Select, Text, TextField,
} from '@able.online/design/react';
import { PageHeader, Screen, RegionError, useTitle } from '../ui/Screen';
import { PanelSkeleton } from '../ui/bits';
import { useUnsavedGuard } from '../app/Shell';
import { navigate } from '../app/router';
import { setPrefs, usePrefs, type Density } from '../app/prefs';
import { done, save, toasts } from '../app/store';
import { WAREHOUSES } from '../data/seed';
import { NotFound } from './NotFound';

const SECTIONS = [
  { id: 'general', label: 'General' }, { id: 'appearance', label: 'Appearance' }, { id: 'notifications', label: 'Notifications' },
  { id: 'dispatch', label: 'Dispatch' }, { id: 'security', label: 'Security' }, { id: 'danger', label: 'Delete workspace' },
] as const;

const KEY = 'quayside.settings';
function stored<T extends object>(id: string, initial: T): T {
  try {
    return { ...initial, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Partial<T>>)[id] };
  } catch {
    return initial;
  }
}
function store(id: string, value: object) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...JSON.parse(localStorage.getItem(KEY) ?? '{}'), [id]: value }));
  } catch { /* Lasts for this visit. */ }
}

export function SettingsPage({ section }: { section: string }) {
  const current = SECTIONS.find((s) => s.id === section);
  useTitle(current?.label ?? 'Not found', 'Settings');
  if (!current) return <NotFound what={`settings for ${section}`} back={{ href: '/settings', label: 'All settings' }} />;
  return (
    <Screen id="settings" what="settings" header={<PageHeader title="Settings" />} skeleton={<PanelSkeleton label="settings" lines={8} />}>
      {(screen) => (
        <div className="ws-Settings">
          <nav aria-label="Settings" className="ws-Settings-nav">
            {SECTIONS.map((s) => (
              <a key={s.id} href={`/settings/${s.id}`} aria-current={s === current ? 'page' : undefined} onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey) return;
                event.preventDefault();
                navigate(`/settings/${s.id}`);
              }}>{s.label}</a>
            ))}
          </nav>
          <div className="ws-Settings-body">
            <Heading level={2} role="title2">{current.label}</Heading>
            {screen.partial && section !== 'appearance' ? <RegionError what={`${current.label.toLowerCase()} settings`} onRetry={screen.retry} /> : (
              <>
                {section === 'general' && <General />}
                {section === 'appearance' && <Appearance />}
                {section === 'notifications' && <Notifications />}
                {section === 'dispatch' && <Dispatch />}
                {section === 'security' && <Security />}
                {section === 'danger' && <Danger />}
              </>
            )}
          </div>
        </div>
      )}
    </Screen>
  );
}

/** A settings form: one draft, one sticky action bar, a guard, and a way back after saving. */
function SettingsForm<T extends object>({ id, initial, children }: { id: string; initial: T; children: (value: T, set: (patch: Partial<T>) => void) => ReactNode }) {
  const [saved, setSaved] = useState(() => stored(id, initial));
  const [draft, setDraft] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const dirty = JSON.stringify(saved) !== JSON.stringify(draft);
  useUnsavedGuard(dirty);
  return (
    <Form className="ws-Form" onSubmit={async (event) => {
      event.preventDefault();
      setBusy(true);
      setFailed(false);
      const before = saved;
      try {
        const { queued } = await save('Workspace settings', () => { store(id, draft); setSaved(draft); });
        done('Settings saved', () => { store(id, before); setSaved(before); setDraft(before); }, queued ? 'They will be sent when you are back online.' : undefined);
      } catch {
        setFailed(true);
      }
      setBusy(false);
    }}>
      {failed && <Banner tone="danger" title="Your settings are not saved">The server did not accept the change. What you entered is still here, so you can try again.</Banner>}
      {children(draft, (patch) => setDraft({ ...draft, ...patch }))}
      <div className="ws-ActionBar">
        <Button type="submit" variant="solid" isPending={busy} isDisabled={!dirty && !busy}>Save changes</Button>
        <Button isDisabled={!dirty || busy} onPress={() => setDraft(saved)}>Discard</Button>
        <Text as="span" role="callout" tone="secondary" aria-live="polite">{dirty ? 'Unsaved changes' : ''}</Text>
      </div>
    </Form>
  );
}

function General() {
  return (
    <SettingsForm id="general" initial={{ name: 'Marlow & Pike', legal: 'Marlow & Pike Wholesale Ltd', email: 'orders@marlowpike.example', currency: 'EUR', zone: 'Europe/London' }}>
      {(v, set) => (
        <>
          <FormSection title="Company">
            <TextField label="Company name" name="name" isRequired value={v.name} onChange={(name) => set({ name })} errorMessage="Enter the company’s name." description="Shown to customers on confirmations and labels." />
            <TextField label="Legal name" name="legal" isRequired value={v.legal} onChange={(legal) => set({ legal })} errorMessage="Enter the name on the trade register." description="Shown on invoices." />
            <TextField label="Reply address" name="email" type="email" isRequired value={v.email} onChange={(email) => set({ email })} errorMessage="Enter an email address, like orders@marlowpike.example." description="Where customers’ replies arrive." />
          </FormSection>
          <FormSection title="Region">
            <Select label="Currency" selectedKey={v.currency} onSelectionChange={(key) => set({ currency: String(key) })} description="Used for reports. Price lists keep their own.">
              <ListBoxItem id="EUR">Euro</ListBoxItem><ListBoxItem id="GBP">Pound sterling</ListBoxItem><ListBoxItem id="PLN">Polish złoty</ListBoxItem>
            </Select>
            <Select label="Time zone" selectedKey={v.zone} onSelectionChange={(key) => set({ zone: String(key) })}>
              <ListBoxItem id="Europe/London">London</ListBoxItem><ListBoxItem id="Europe/Amsterdam">Amsterdam</ListBoxItem><ListBoxItem id="Europe/Warsaw">Warsaw</ListBoxItem>
            </Select>
          </FormSection>
        </>
      )}
    </SettingsForm>
  );
}

function Appearance() {
  const prefs = usePrefs();
  return (
    <div className="ws-Form">
      <Text tone="secondary">These choices apply at once, on this device only.</Text>
      <RadioGroup label="Look" variant="card" value={prefs.language} onChange={(language) => setPrefs({ language: language as 'technical' | 'friendly' })}>
        <Radio value="technical" description="Square, dense and flat. Fits the most on a screen.">Technical</Radio>
        <Radio value="friendly" description="Rounded, roomier and softer. Easier on long days.">Friendly</Radio>
      </RadioGroup>
      <div className="ws-Field">
        <span id="scheme-label" className="able-Field-label">Colour scheme</span>
        <SegmentedControl aria-labelledby="scheme-label" value={prefs.scheme} onChange={(scheme) => setPrefs({ scheme: scheme as 'auto' | 'light' | 'dark' })}>
          <Segment value="auto">System</Segment><Segment value="light">Light</Segment><Segment value="dark">Dark</Segment>
        </SegmentedControl>
      </div>
      <Select label="Density" selectedKey={prefs.density} onSelectionChange={(key) => setPrefs({ density: key as Density })} description="Changes the space between things, never the size of the text.">
        <ListBoxItem id="auto">Match the look</ListBoxItem><ListBoxItem id="compact">Compact</ListBoxItem><ListBoxItem id="regular">Regular</ListBoxItem><ListBoxItem id="comfortable">Comfortable</ListBoxItem>
      </Select>
    </div>
  );
}

const TOPICS = [
  { id: 'failed', label: 'An order fails', hint: 'Payment, address or customs' }, { id: 'assigned', label: 'Something is assigned to me', hint: 'Orders and conversations' },
  { id: 'late', label: 'A shipment runs late', hint: 'As soon as the carrier says so' }, { id: 'stock', label: 'Stock runs low', hint: 'Once a day, at 08:00' }, { id: 'import', label: 'An import finishes', hint: 'Only imports you started' },
];
function Notifications() {
  return (
    <SettingsForm id="notifications" initial={{ app: ['failed', 'assigned', 'late', 'import'], email: ['failed', 'stock'] } as { app: string[]; email: string[] }}>
      {(v, set) => (
        <div className="ws-Matrix" role="table" aria-label="Notifications">
          <div role="row"><span role="columnheader">Tell me when</span><span role="columnheader">In the app</span><span role="columnheader">By email</span></div>
          {TOPICS.map((t) => (
            <div role="row" key={t.id}>
              <span role="rowheader" className="ws-Two"><span>{t.label}</span><Text as="span" role="footnote" tone="secondary">{t.hint}</Text></span>
              {(['app', 'email'] as const).map((channel) => (
                <span role="cell" key={channel}>
                  <Checkbox aria-label={`${t.label}, ${channel === 'app' ? 'in the app' : 'by email'}`} isSelected={v[channel].includes(t.id)}
                    onChange={(on) => set({ [channel]: on ? [...v[channel], t.id] : v[channel].filter((x) => x !== t.id) })} />
                </span>
              ))}
            </div>
          ))}
        </div>
      )}
    </SettingsForm>
  );
}

function Dispatch() {
  return (
    <SettingsForm id="dispatch" initial={{ cutoff: { Bristol: '16:00', Rotterdam: '17:30', Gdańsk: '15:00' } as Record<string, string>, free: 500, carriage: 18.5, split: true }}>
      {(v, set) => (
        <>
          <FormSection title="Cut-off times" description="Orders confirmed before this time leave the same day.">
            {WAREHOUSES.map((w) => (
              <Select key={w} label={w} selectedKey={v.cutoff[w]} onSelectionChange={(key) => set({ cutoff: { ...v.cutoff, [w]: String(key) } })}>
                {['13:00', '14:00', '15:00', '16:00', '17:00', '17:30', '18:00'].map((t) => <ListBoxItem key={t} id={t}>{t}</ListBoxItem>)}
              </Select>
            ))}
          </FormSection>
          <FormSection title="Carriage">
            <NumberField label="Standard carriage" minValue={0} step={0.5} value={v.carriage} onChange={(carriage) => set({ carriage })} formatOptions={{ style: 'currency', currency: 'EUR' }} />
            <NumberField label="Free carriage from" minValue={0} step={50} value={v.free} onChange={(free) => set({ free })} formatOptions={{ style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }} description="Order value before tax." />
            <Checkbox isSelected={v.split} onChange={(split) => set({ split })} description="The customer pays carriage once.">Allow part shipments</Checkbox>
          </FormSection>
        </>
      )}
    </SettingsForm>
  );
}

function Security() {
  return (
    <SettingsForm id="security" initial={{ twoStep: true, timeout: '12', domains: 'marlowpike.example' }}>
      {(v, set) => (
        <>
          <FormSection title="Signing in">
            <Checkbox isSelected={v.twoStep} onChange={(twoStep) => set({ twoStep })} description="A passkey or a code from an app, for everyone in the workspace.">Require a second step</Checkbox>
            <RadioGroup label="Sign people out after" value={v.timeout} onChange={(timeout) => set({ timeout })}>
              <Radio value="1">1 hour without activity</Radio><Radio value="12">12 hours without activity</Radio><Radio value="720">30 days</Radio>
            </RadioGroup>
          </FormSection>
          <FormSection title="Who can join">
            <TextField label="Allowed email domain" isRequired value={v.domains} onChange={(domains) => set({ domains })} errorMessage="Enter a domain, like marlowpike.example." description="People with this domain can ask to join. An admin still approves them." />
          </FormSection>
        </>
      )}
    </SettingsForm>
  );
}

function Danger() {
  const [open, setOpen] = useState(false);
  const [leave, setLeave] = useState(false);
  const [typed, setTyped] = useState('');
  const name = stored('general', { name: 'Marlow & Pike' }).name;
  const matches = typed.trim().toLowerCase() === name.toLowerCase();
  return (
    <div className="ws-Danger">
      <div>
        <div className="ws-Two"><strong>Leave this workspace</strong><Text as="span" tone="secondary" role="callout">Your records stay. An admin can invite you back.</Text></div>
        <Button onPress={() => setLeave(true)}>Leave workspace</Button>
      </div>
      <div>
        <div className="ws-Two"><strong>Delete this workspace</strong><Text as="span" tone="secondary" role="callout">Deletes 4,200 orders, 340 customers and every price list, for all 46 people. This cannot be undone.</Text></div>
        <Button tone="danger" onPress={() => setOpen(true)}>Delete workspace</Button>
      </div>
      <AlertDialog isOpen={leave} onOpenChange={setLeave} title="Leave Marlow & Pike?" description="You lose access straight away. You are the only admin online, so ask another admin before you go."
        actions={[{ label: 'Stay', role: 'cancel' }, { label: 'Leave workspace', role: 'destructive', onPress: () => toasts.add({ title: 'This is a sample, so you are still here', status: 'info' }, { timeout: 6000 }) }]} />
      <Dialog title={`Delete ${name}?`} isOpen={open} onOpenChange={(next) => { setOpen(next); if (!next) setTyped(''); }}
        description="Orders, customers, prices and history are deleted for everyone. Nobody can bring them back, including us.">
        <Form onSubmit={(event) => {
          event.preventDefault();
          if (!matches) return;
          setOpen(false);
          setTyped('');
          toasts.add({ title: 'This is a sample, so nothing was deleted', status: 'info' }, { timeout: 8000 });
        }}>
          <TextField label={`Type “${name}” to confirm`} autoFocus autoComplete="off" value={typed} onChange={setTyped} />
          <div className="ws-Actions">
            <Button onPress={() => setOpen(false)}>Keep workspace</Button>
            <Button type="submit" variant="solid" tone="danger" isDisabled={!matches}>Delete workspace</Button>
          </div>
        </Form>
      </Dialog>
    </div>
  );
}
