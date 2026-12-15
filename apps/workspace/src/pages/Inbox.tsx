import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Badge, Button, EmptyState, FilterBar, Form, Icon, Link, List, ListItem, PropertyList, Segment, SegmentedControl, SplitPane, Text, TextField,
} from '@able.online/design/react';
import { PageHeader, Screen, RegionError, useTitle } from '../ui/Screen';
import { PersonName, Status, TableSkeleton, useMedia } from '../ui/bits';
import { useDemo, type Screen as ScreenInfo } from '../app/demo';
import { setQuery, useRoute, type Patch } from '../app/router';
import { all, byId, done, save, toasts, update, useData } from '../app/store';
import { ago, dateTime, money, number, plural } from '../data/format';
import { inboxStatus, orderStatus } from '../data/labels';
import { ME, NOW } from '../data/seed';
import type { Conversation } from '../data/types';
import { AssignDialog } from './Orders';

const KINDS = ['Delivery', 'Stock', 'Payment', 'Returns', 'Account'] as const;
const FILTERS = [
  { key: 'assignee', label: 'Assigned to', options: [{ id: 'none', label: 'Nobody' }, { id: 'me', label: 'Me' }] },
  { key: 'kind', label: 'About', options: KINDS.map((k) => ({ id: k.toLowerCase(), label: k })) },
];

export function InboxPage() {
  useTitle('Inbox');
  useData();
  return (
    <Screen id="inbox" what="the inbox" header={<PageHeader title="Inbox" />} skeleton={<TableSkeleton label="inbox" rows={9} />}>
      {(screen) => <Inbox screen={screen} />}
    </Screen>
  );
}

function Inbox({ screen }: { screen: ScreenInfo }) {
  const { query } = useRoute();
  const demo = useDemo();
  const narrow = useMedia('(max-width: 799px)');
  const region = useRef<HTMLDivElement>(null);
  const [assigning, setAssigning] = useState(false);
  const status = query.get('status') ?? 'open';
  const assignee = query.get('assignee');
  const kind = demo === 'no-results' && !query.get('kind') ? 'account' : query.get('kind');
  const rows = screen.empty ? [] : all('inbox');
  const found = useMemo(() => (demo === 'no-results' ? [] : rows.filter((c) =>
    c.status === status && (!assignee || (assignee === 'none' ? !c.assigneeId : c.assigneeId === ME)) && (!kind || c.kind.toLowerCase() === kind)).slice(0, 80)),
  [rows, status, assignee, kind, demo]);
  const sel = query.get('sel');
  const selected = new Set(sel ? sel.split(',') : []);
  const openId = query.get('open') ?? (narrow ? null : found[0]?.id ?? null);
  const open = rows.find((c) => c.id === openId);
  const focusList = () => requestAnimationFrame(() => region.current?.querySelector<HTMLElement>('[role=grid] [role=row]')?.focus());
  const clear = () => { setQuery({ sel: null }, { replace: true }); focusList(); };

  if (!rows.length) {
    return <EmptyState icon={<Icon name="inbox" />} title="The inbox is clear">Messages from customers arrive here, matched to the order they are about. You can assign, snooze and answer them without leaving the page.</EmptyState>;
  }

  const value: Record<string, string> = {};
  for (const f of FILTERS) {
    const id = f.key === 'kind' ? kind : assignee;
    const option = f.options.find((o) => o.id === id);
    if (option) value[f.label] = option.label;
  }

  const list = (
    <div className="ws-Inbox-list" ref={region}>
      {selected.size > 0 ? (
        <div className="ws-Bulk" role="group" aria-label="Actions for selected conversations">
          <strong role="status">{number(selected.size)} selected</strong>
          <Button iconStart={<Icon name="user" />} onPress={() => setAssigning(true)}>Assign</Button>
          <Button iconStart={<Icon name="check" />} onPress={() => {
            const ids = [...selected];
            const undo = update('inbox', ids, { status: 'done', unread: false });
            clear();
            done(`${plural(ids.length, 'conversation')} marked done`, undo);
          }}>Mark done</Button>
          <Button variant="ghost" onPress={clear}>Clear selection</Button>
        </div>
      ) : (
        <div className="ws-Inbox-filters">
          <SegmentedControl aria-label="Show" value={status} onChange={(next) => setQuery({ status: next === 'open' ? null : next, open: null, sel: null })}>
            <Segment value="open">Open</Segment><Segment value="snoozed">Snoozed</Segment><Segment value="done">Done</Segment>
          </SegmentedControl>
        <FilterBar filters={FILTERS.map((f) => ({ label: f.label, options: f.options.map((o) => o.label) }))} value={value}
          onChange={(next) => {
            const patch: Patch = { open: null, sel: null, demo: demo === 'no-results' ? null : demo === 'live' ? null : demo };
            for (const f of FILTERS) patch[f.key] = f.options.find((o) => o.label === next[f.label])?.id ?? null;
            setQuery(patch);
          }} />
        </div>
      )}
      {found.length === 0 ? (
        <EmptyState icon={<Icon name="check" />} title="Nothing matches" action={<Button onPress={() => setQuery({ status: null, assignee: null, kind: null, sel: null, open: null, demo: null })}>Show all open</Button>}>
          No {inboxStatus[status as Conversation['status']]?.label.toLowerCase()} conversations{kind && ` about ${kind}`}{assignee && ` assigned to ${assignee === 'me' ? 'you' : 'nobody'}`}.
        </EmptyState>
      ) : (
        <List aria-label="Conversations" className="ws-List ws-Inbox-items" items={found} selectionMode="multiple" selectedKeys={selected} dependencies={[openId, sel]}
          onSelectionChange={(keys) => setQuery({ sel: (keys === 'all' ? found.map((c) => c.id) : [...keys]).join(',') }, { replace: true })}
          onAction={(key) => {
            setQuery({ open: String(key) });
            const c = byId('inbox', String(key));
            if (c?.unread) update('inbox', [c.id], { unread: false });
          }}>
          {(c) => (
            <ListItem id={c.id} textValue={c.subject} className="ws-Inbox-item" data-open={c.id === openId || undefined}>
              <span className="ws-List-text">
                <span className="ws-Inbox-top">
                  <Text as="span" role="callout" tone="secondary" lines={1}>{byId('customers', c.customerId)!.name}</Text>
                  <Text as="span" role="footnote" tone="secondary">{ago(c.updated)}</Text>
                </span>
                <span className="ws-List-title" data-unread={c.unread || undefined}>{c.unread && <span className="able-visually-hidden">Unread: </span>}{c.subject}</span>
                <span className="ws-Inbox-tags">
                  {c.priority === 'urgent' && <Badge tone="danger">Urgent</Badge>}
                  <Badge>{c.kind}</Badge>
                  <PersonName id={c.assigneeId} />
                </span>
              </span>
            </ListItem>
          )}
        </List>
      )}
      <AssignDialog count={selected.size} noun="conversation" isOpen={assigning} onClose={() => setAssigning(false)} onAssign={async (person) => {
        const ids = [...selected];
        try {
          const { result: undo, queued } = await save(`Assign ${plural(ids.length, 'conversation')}`, () => update('inbox', ids, { assigneeId: person }));
          setAssigning(false);
          clear();
          done(`${plural(ids.length, 'conversation')} assigned to ${byId('people', person)!.name}`, undo, queued ? 'It will be sent when you are back online.' : undefined);
        } catch {
          toasts.add({ status: 'danger', title: 'Nothing was reassigned', description: 'The server did not accept the change. Your selection is kept, so you can try again.' });
          setAssigning(false);
        }
      }} />
    </div>
  );

  const detail = open ? (
    <Conversation key={open.id} conversation={open} partial={screen.partial} retry={screen.retry} onBack={narrow ? () => { setQuery({ open: null }); focusList(); } : undefined} />
  ) : (
    <EmptyState icon={<Icon name="message" />} title="Choose a conversation">Press Enter on a row to read it here.</EmptyState>
  );

  if (narrow) return open ? detail : list;
  return <SplitPane label="Conversation list" storageKey="quayside.inbox-split" defaultSize={40} primary={list} className="ws-Inbox">{detail}</SplitPane>;
}

function Conversation({ conversation: c, partial, retry, onBack }: { conversation: Conversation; partial: boolean; retry: () => void; onBack?: () => void }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const order = byId('orders', c.orderId);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (onBack) heading.current?.focus();
    // Only when it opens as a page of its own on a narrow screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <article className="ws-Conversation" aria-labelledby="conversation-title">
      {onBack && <Button variant="ghost" className="ws-Back" iconStart={<Icon name="arrow-left" />} onPress={onBack}>Inbox</Button>}
      <header className="ws-Conversation-head">
        <div>
          <h2 id="conversation-title" ref={heading} tabIndex={-1}>{c.subject}</h2>
          <Text as="p" role="callout" tone="secondary">{c.contact}, <Link href={`/customers/${c.customerId}`}>{byId('customers', c.customerId)!.name}</Link></Text>
        </div>
        <div className="ws-Actions">
          <Button onPress={() => setAssigning(true)} iconStart={<Icon name="user" />}>{c.assigneeId ? `Assigned to ${byId('people', c.assigneeId)!.name}` : 'Assign'}</Button>
          {c.status === 'done'
            ? <Button onPress={() => done('Conversation reopened', update('inbox', [c.id], { status: 'open' }))}>Reopen</Button>
            : <Button onPress={() => done('Conversation marked done', update('inbox', [c.id], { status: 'done', unread: false }))} iconStart={<Icon name="check" />}>Mark done</Button>}
        </div>
      </header>
      {order && (partial ? <RegionError what="the order" onRetry={retry} /> : (
        <PropertyList className="ws-Context" items={[
          { label: 'Order', value: <span className="ws-Pair"><Link href={`/orders/${order.id}`}>{order.id}</Link> <Status of={orderStatus} value={order.status} /></span> },
          { label: 'Value', value: money(order.total) },
        ]} />
      ))}
      <ol className="ws-Messages">
        {c.messages.map((m, i) => (
          <li key={i} data-mine={m.mine || undefined}>
            <div className="ws-Message-from"><strong>{m.from}</strong> <Text as="time" role="footnote" tone="secondary" dateTime={new Date(m.at).toISOString()}>{dateTime(m.at)}</Text></div>
            <p>{m.body}</p>
          </li>
        ))}
      </ol>
      <Form className="ws-Reply" onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        try {
          const { queued } = await save(`Reply to ${c.contact}`, () => update('inbox', [c.id], (row) => ({
            messages: [...row.messages, { from: 'Marlow & Pike', mine: true, at: NOW, body: text.trim() }], assigneeId: row.assigneeId ?? ME,
          })));
          setText('');
          toasts.add({ status: 'success', title: queued ? 'Reply saved on this device' : `Reply sent to ${c.contact}`, description: queued ? 'It will be sent when you are back online.' : undefined }, { timeout: 6000 });
        } catch {
          toasts.add({ status: 'danger', title: 'Your reply was not sent', description: 'The text is still in the box. Try again in a moment.' });
        }
        setBusy(false);
      }}>
        <TextField label={`Reply to ${c.contact}`} rows={3} isRequired value={text} onChange={setText} errorMessage="Write a reply before sending it." />
        <Button type="submit" variant="solid" isPending={busy}>Send reply</Button>
      </Form>
      <AssignDialog count={1} noun="conversation" isOpen={assigning} onClose={() => setAssigning(false)} onAssign={(person) => {
        const undo = update('inbox', [c.id], { assigneeId: person });
        setAssigning(false);
        done(`Assigned to ${byId('people', person)!.name}`, undo);
      }} />
    </article>
  );
}
