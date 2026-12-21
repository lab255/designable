'use client';

import { createAgentStore, AgentPane, AgentProvider, useAgent, AgentLauncher, useAgentScope } from '@able.online/design/agent';
import { claudeAdapter } from './claude';
import { assistant, documentName, DraftScope, fillPrompt, orderTools, readOrder, connect, prompts } from './assistant';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  AlertDialog, Avatar, Button, CommandPalette, ButtonLink, DialogTrigger, Icon, Menu, MenuHeader, MenuItem, MenuSection, MenuTrigger, Popover, PopoverTrigger,
  SplitPane, Sheet, Sidebar, SidebarItem, Text, Toast, type Command,
} from '@able.online/design/react';
import { all, byId, flush, pendingChanges, toasts, useData } from './store';
import { DEMO_STATES, useDemo, useOffline } from './demo';
import { DESTINATIONS, NAV, sectionOf } from './nav';
import { navigate, setGuard, setQuery, useRoute } from './router';
import { setPrefs, usePrefs } from './prefs';
import { ME, NOW } from '../data/seed';
import { clock, number, plural } from '../data/format';
import { orderStatus } from '../data/labels';
import { useMedia } from '../ui/bits';

/** The mark: three piles under a quay. */
function Mark() {
  return (
    <svg className="ws-Mark" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M2.5 7h19M6 7v13M12 7v13M18 7v13M2.5 3.5h19" />
    </svg>
  );
}

function Navigation() {
  const { path } = useRoute();
  useData();
  const current = sectionOf(path);
  const counts: Record<string, number> = {
    '/inbox': all('inbox').filter((c) => c.status === 'open' && !c.assigneeId).length,
    '/orders': all('orders').filter((o) => o.status === 'failed').length,
  };
  const meaning: Record<string, string> = { '/inbox': 'unassigned', '/orders': 'failed' };
  return (
    <div className="ws-Nav">
      <div className="ws-Brand">
        <Mark />
        <span>
          <strong>Quayside</strong>
          <Text as="span" role="footnote" tone="secondary">Marlow &amp; Pike</Text>
        </span>
      </div>
      <Sidebar aria-label="Main">
        {NAV.map(({ group, items }) => (
          <div key={group} role="group" aria-label={group} className="ws-Nav-group">
            <Text as="div" role="overline" tone="secondary" className="ws-Nav-label" aria-hidden="true">{group}</Text>
            {items.map((d) => (
              <SidebarItem key={d.path} href={d.path} isCurrent={current === d}>
                <Icon name={d.icon} />
                <span className="ws-Nav-text">{d.label}</span>
                {!!counts[d.path] && (
                  <span className="ws-Nav-count">{number(counts[d.path]!)}<span className="able-visually-hidden"> {meaning[d.path]}</span></span>
                )}
              </SidebarItem>
            ))}
          </div>
        ))}
      </Sidebar>
    </div>
  );
}

function Palette() {
  const { open, send } = useAgent();
  const demo = useDemo();
  const { query } = useRoute();
  const { language, scheme } = usePrefs();
  const commands = useMemo<Command[]>(() => [
    ...DESTINATIONS.map((d) => ({ id: d.path, label: d.label, group: 'Go to' })),
    { id: '/orders/new', label: 'New order', group: 'Actions' },
    { id: '/imports/new', label: 'Import data', group: 'Actions' },
    { id: '/people?invite=1', label: 'Invite a person', group: 'Actions' },
    { id: 'language', label: language === 'technical' ? 'Switch to the friendly look' : 'Switch to the technical look', group: 'Appearance' },
    { id: 'scheme', label: scheme === 'dark' ? 'Use the light scheme' : 'Use the dark scheme', group: 'Appearance' },
    { id: '/settings/appearance', label: 'Appearance settings', group: 'Appearance' },
  ], [language, scheme]);
  // Anything with a number can be reached by typing it; names work too.
  const search = useCallback(async (text: string): Promise<Command[]> => {
    const q = text.toLowerCase();
    const also = (id: string) => DESTINATIONS.find((d) => d.path === id)?.also ?? '';
    const pages = commands.filter((c) => `${c.label} ${also(c.id)}`.toLowerCase().includes(q));
    const orders = all('orders').filter((o) => o.id.toLowerCase().includes(q) || o.reference.toLowerCase().includes(q)).slice(0, 5)
      .map((o) => ({ id: `/orders/${o.id}`, group: 'Orders', label: `${o.id}, ${byId('customers', o.customerId)!.name}, ${orderStatus[o.status].label}` }));
    const customers = all('customers').filter((c) => c.name.toLowerCase().includes(q)).slice(0, 5)
      .map((c) => ({ id: `/customers/${c.id}`, group: 'Customers', label: c.name }));
    const products = q.length > 2 ? all('products').filter((p) => `${p.id} ${p.name}`.toLowerCase().includes(q)).slice(0, 5)
      .map((p) => ({ id: `/products?open=${p.id}`, group: 'Products', label: `${p.name} (${p.id})` })) : [];
    return [...pages, ...orders, ...customers, ...products,
      ...(!text.trim() || pages.some(c => c.label.toLowerCase() === q) || demo === 'denied' ? [] : [{ id: 'ask', label: 'Ask Assistant: ' + text, group: 'Assistant' }])];
  }, [commands, demo]);
  const isOpen = query.get('find') === '1';
  return (
    <CommandPalette trigger shortcut className="ws-Palette" commands={commands} search={search} isOpen={isOpen}
      onOpenChange={(open) => setQuery({ find: open ? '1' : null }, { replace: true })}
      onSelect={({ id, label }) => {
        if (id === 'ask') {
          requestAnimationFrame(() => { open(); void send(label.slice('Ask Assistant: '.length)); });
          return;
        }
        if (id === 'language') setPrefs({ language: language === 'technical' ? 'friendly' : 'technical' });
        else if (id === 'scheme') setPrefs({ scheme: scheme === 'dark' ? 'light' : 'dark' });
        else navigate(id);
      }} />
  );
}

/** The state of the connection, and what is waiting for it. */
function SyncStatus() {
  const offline = useOffline();
  const narrow = useMedia('(max-width: 639px)');
  useData();
  const pending = pendingChanges();
  const state = `${offline ? 'Offline' : 'Sending'}${pending.length ? `, ${pending.length} waiting` : ''}`;
  useEffect(() => {
    if (!offline) void flush();
  }, [offline]);
  if (!offline && !pending.length) return null;
  return (
    <PopoverTrigger>
      {narrow
        ? <Button variant="ghost" className="ws-Sync" iconOnly aria-label={state}><Icon name={offline ? 'offline' : 'retry'} /></Button>
        : <Button variant="ghost" className="ws-Sync" iconStart={<Icon name={offline ? 'offline' : 'retry'} />}>{state}</Button>}
      <Popover placement="bottom end">
        <div className="ws-SyncDetail" role="dialog" aria-label="Connection">
          <Text role="headline">{offline ? 'You are offline' : 'Sending your changes'}</Text>
          <Text role="callout" tone="secondary">
            {pending.length
              ? `${plural(pending.length, 'change is', 'changes are')} saved on this device and will be sent when you are back online.`
              : `You are looking at data from ${clock(NOW)}. You can keep working; changes are sent when you are back online.`}
          </Text>
          {pending.length > 0 && <ul>{pending.map((p) => <li key={p.id}>{p.label}</li>)}</ul>}
        </div>
      </Popover>
    </PopoverTrigger>
  );
}

function DemoControl() {
  const { store, sessions } = useAgent();
  const demo = useDemo();
  const narrow = useMedia('(max-width: 639px)');
  const label = DEMO_STATES.find((s) => s.id === demo)!.label;
  return (
    <MenuTrigger>
      <Button variant={demo === 'live' ? 'ghost' : 'soft'} iconStart={narrow ? undefined : <Icon name="eye" />} iconOnly={narrow} aria-label={narrow ? `Demo: ${label}` : undefined}>
        {narrow ? <Icon name="eye" /> : `Demo: ${label}`}
      </Button>
      <Popover placement="bottom end">
        <Menu aria-label="Demo state" selectionMode="single" selectedKeys={[demo]} onAction={(key) => key === 'external' ? connect(store) : setQuery({ demo: key === 'live' ? null : String(key) })}>
          <MenuSection>
            <MenuHeader>See this page when…</MenuHeader>
            {DEMO_STATES.map((s) => (
              <MenuItem key={s.id} id={s.id} textValue={s.label}>
                <span className="ws-Demo-item">{s.label}<Text as="span" role="footnote" tone="secondary">{s.hint}</Text></span>
              </MenuItem>
            ))}
          </MenuSection>
          <MenuSection>
            <MenuItem id="external" isDisabled={sessions.length > 1 || demo === 'denied'}>Connect an external agent</MenuItem>
          </MenuSection>
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}

function Account() {
  const me = byId('people', ME)!;
  return (
    <MenuTrigger>
      <Button variant="ghost" iconOnly aria-label={`${me.name.split(' ').map((w) => w[0]).join('')}, account of ${me.name}`}><Avatar name={me.name} size="small" decorative /></Button>
      <Popover placement="bottom end">
        <Menu aria-label="Account" onAction={(key) => navigate(String(key))}>
          <MenuSection>
            <MenuHeader>{me.name}</MenuHeader>
            <MenuItem id="/settings/appearance" iconStart={<Icon name="sparkle" />}>Appearance</MenuItem>
            <MenuItem id="/settings/notifications" iconStart={<Icon name="message" />}>Notifications</MenuItem>
            <MenuItem id="/settings/security" iconStart={<Icon name="lock" />}>Security</MenuItem>
            <MenuItem id="/sign-in" iconStart={<Icon name="sign-out" />}>Sign out</MenuItem>
          </MenuSection>
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}

/** Asks before unsaved work is lost. Mounted once; pages register through `useUnsavedGuard`. */
let askLeave: ((proceed: () => void) => void) | null = null;
export function LeaveGuard() {
  const [proceed, setProceed] = useState<(() => void) | null>(null);
  useEffect(() => {
    askLeave = (fn) => setProceed(() => fn);
    return () => { askLeave = null; };
  }, []);
  return (
    <AlertDialog isOpen={!!proceed} onOpenChange={(open) => !open && setProceed(null)} title="Leave without saving?"
      description="Your changes on this page have not been saved and will be lost."
      actions={[
        { label: 'Keep editing', role: 'cancel' },
        { label: 'Leave page', role: 'destructive', onPress: () => proceed?.() },
      ]} />
  );
}
export function useUnsavedGuard(dirty: boolean) {
  const ref = useRef(dirty);
  ref.current = dirty;
  useEffect(() => {
    setGuard({ when: () => ref.current, ask: (proceed) => askLeave?.(proceed) });
    return () => setGuard(null);
  }, []);
}

/** Moves focus to the new page's title so keyboard and screen-reader users arrive where the content is. */
function useArrival(path: string) {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    // A link that names a field (`?focus=postcode`) lands in that field instead.
    if (new URLSearchParams(location.search).has('focus')) return;
    const heading = document.querySelector<HTMLElement>('main h1');
    if (!heading) return;
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }, [path]);
}

export function Shell({ bare = false, children }: {
  /** Before there is a workspace to navigate, show only the brand. */
  bare?: boolean;
  children: ReactNode;
}) {
  const { path } = useRoute();
  const demo = useDemo();
  const offline = useOffline();
  const scope = useMemo(() => path === '/orders/new' ? 'draft-' + crypto.randomUUID() : '', [path]);
  const [store] = useState(() => createAgentStore({ purpose: 'product' }));
  useEffect(() => () => store.stop(), [store]);
  const [live] = useState(() => import.meta.env.WORKSPACE_CLAUDE ? claudeAdapter() : undefined);
  const adapter = useMemo(() => live ?? assistant(scope, store), [live, scope, store]);
  return <AgentProvider store={store} offline={offline} adapter={adapter} tools={orderTools}
    policy={{ auto: { scopes: ['orders'], maxCalls: 50 }, blocked: demo === 'denied' ? 'You need editing access to use the assistant.' : undefined }}>
    <DraftScope.Provider value={scope}><Workspace bare={bare} scope={scope}>{children}</Workspace></DraftScope.Provider>
  </AgentProvider>;
}

function Workspace({ bare, scope, children }: { bare: boolean; scope: string; children: ReactNode }) {
  const { path, query } = useRoute();
  const demo = useDemo();
  const { store } = useAgent();
  const version = useData();
  const [sample, attach] = useState<File>();
  const [includeDraft, include] = useState(true);
  useEffect(() => { attach(undefined); include(true); }, [scope]);
  const context = [
    ...(scope && includeDraft ? [{ id: scope, target: scope, label: 'New order' }] : []),
    ...(sample ? [{ id: 'sample', file: sample, label: sample.name }] : []),
  ];
  // Collection owns reveal on Orders. Other routes still need reads for Undo.
  useAgentScope(path === '/orders' ? 'workspace' : 'orders', { read: readOrder });
  useEffect(() => store.refresh(), [store, version]);
  const compact = useMedia('(max-width: 959px)');
  const narrow = useMedia('(width < 45rem)');
  const opened = !bare && query.has('assistant');
  const toggle = (show: boolean) => setQuery({ assistant: show ? '1' : null }, { replace: true });
  const [menu, setMenu] = useState(false);
  const offline = useOffline();
  useArrival(path);
  useEffect(() => setMenu(false), [path]);
  return (
    <div className="ws-Shell" data-bare={bare || undefined}>
      <a className="able-visually-hidden ws-Skip" href="#main" onClick={(event) => {
        event.preventDefault();
        document.getElementById('main')?.focus();
      }}>Skip to content</a>
      {!compact && !bare && <div className="ws-Shell-side"><Navigation /></div>}
      <div className="ws-Shell-body">
        <header className="ws-Top">
          {compact && !bare && (
            <DialogTrigger isOpen={menu} onOpenChange={setMenu}>
              <Button variant="ghost" iconOnly aria-label="Menu"><Icon name="menu" /></Button>
              <Sheet title="Menu" edge="start"><Navigation /></Sheet>
            </DialogTrigger>
          )}
          {bare ? <strong className="ws-Bare-brand"><Mark />Quayside</strong> : <Palette />}
          <div className="ws-Top-end">
            {!bare && <AgentLauncher iconOnly={compact} />}
            <SyncStatus />
            <DemoControl />
            {bare ? <ButtonLink variant="ghost" href="/sign-in">Sign in</ButtonLink> : <Account />}
          </div>
        </header>
        {/* Keep the page mounted when the dock opens, even across the sheet breakpoint. */}
        <style>{`
          .ws-Work:not([data-dock]) > .able-SplitPane-track { display: block; }
          .ws-Work:not([data-dock]) > .able-SplitPane-track > .able-SplitPane-tools { display: none; }
          /* Show centres the target or its focusable child. Reserve the sticky bar above either. */
          .ws-Main [data-agent-target], .ws-Main [data-agent-target] [tabindex] { scroll-margin-block-start: calc(3.25rem + var(--able-space-group)); }
          .ws-Lines .ws-Two.able-AgentTarget { display: grid; }
          :is(.ws-Address .able-AgentTarget, .ws-Lines .ws-Two) > .able-AgentBadge { inset-inline-end: 0; max-inline-size: var(--able-hit-target); padding: 0; }
          :is(.ws-Address .able-AgentTarget, .ws-Lines .ws-Two) > .able-AgentBadge > span { display: none; }
          .ws-Work[data-dock] .ws-Main { container-type: inline-size; }
          @container (width < 50rem) {
            .ws-Main .ws-Split, .ws-Main .ws-Form-row { grid-template-columns: minmax(0, 1fr); }
          }
          @container (width < 34rem) {
            .ws-Main .ws-Lines > li { grid-template-columns: 8rem minmax(0, 1fr) auto; }
            .ws-Main .ws-Lines > li > :first-child { grid-column: 1 / 3; }
            .ws-Main .ws-Lines > li > .able-Button { grid-column: 3; grid-row: 1; }
            .ws-Main .ws-Lines > li > .ws-Lines-amount { grid-column: 2 / 4; }
          }
          @media (width < 45rem) {
            .ws-ActionBar[data-new-order] { position: static; }
            /* Give the postcode choices the bottom edge when the sheet closes. */
            body:has(.ws-ActionBar[data-new-order]):has(.ws-Main [data-agent-state="question"]) .able-ToastRegion:not(.ws-Notifications) {
              inset-block-start: 3.25rem;
              inset-block-end: auto;
              inset-inline-end: var(--able-space-xs);
              max-inline-size: calc(100vi - 4.5rem);
            }
            .ws-Top { gap: var(--able-space-xxs); padding-inline: var(--able-space-xs); }
            .ws-Top .ws-Palette > .able-Button { min-inline-size: 0; }
            .ws-Top .ws-Palette kbd { display: none; }
          }
        `}</style>
        <SplitPane className="ws-Work" label="Workspace" storageKey="quayside.assistant" data-dock={opened && !narrow || undefined}
          minSize={48} maxSize={narrow || compact ? 58 : 66} defaultSize={60} reflow="none" collapsible={false} primary={
        <main id="main" tabIndex={-1} className="ws-Main">
          {offline && (
            <div className="ws-Offline" role="status">
              <Icon name="offline" /> <span><strong>Offline.</strong> Showing data from {clock(NOW)}. Your changes are kept on this device until you reconnect.</span>
            </div>
          )}
          {children}
        </main>}>
          {!bare && <AgentPane shortcut isOpen={opened} onOpenChange={toggle}
            style={narrow ? undefined : { position: 'sticky', insetBlockStart: '3.25rem', blockSize: 'calc(100dvh - 3.25rem)' }}
            unavailable={demo === 'denied' ? 'You need editing access to use the assistant.' : undefined}
            emptyState={scope && !sample ? <>
              <Text role="headline">Fill an order from a PDF</Text>
              <Text role="callout">This demo recognises PO-2291.pdf. Files stay on this device.</Text>
              <Button onPress={() => attach(new File(['Sample purchase order'], documentName, { type: 'application/pdf' }))}>
                Attach sample PDF
              </Button>
            </> : path === '/orders' ? 'Ask about these orders, or have Assistant change them.' : undefined}
            prompts={sample ? [fillPrompt] : prompts(path)} composer={{ accept: '.pdf', context,
              onContextChange: scope ? next => {
                include(next.some(c => c.id === scope));
                if (!next.some(c => c.id === 'sample')) attach(undefined);
              } : undefined,
              placeholder: scope ? 'Attach PO-2291.pdf and ask to fill' : undefined }}
            />}
        </SplitPane>
      </div>
      <Toast queue={toasts} className="ws-Notifications" />
      <LeaveGuard />
    </div>
  );
}
