'use client';

import { StableLabel } from '../layout/StableLabel';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  AppShell,
  Avatar,
  RadioGroup,
  Radio,
  MenuTrigger,
  Menu,
  MenuItem,
  Popover,
  SearchField,
  Icon,
  Divider,
  Stack,
  Inline,
  Grid,
  Surface,
  Text,
  Heading,
  Button,
  TextField,
  Switch,
  Breadcrumbs,
  Breadcrumb,
  Link,
  Badge,
  Tabs,
  TabList,
  Tab,
  TabPanel,
  List,
  ListItem,
  EmptyState,
  PageHeader,
  DataGrid,
  PropertyList,
  FilterBar,
  SplitPane,
  CommandPalette,
  Wizard,
  PermissionState,
  ErrorState,
  OfflineNotice,
  type DataColumn,
  type SortDescriptor,
  type FilterValues,
  type Command,
} from '../index';

import {
  names,
  Navigation,
  Overview,
  Panel,
  OrderProperties,
  Items,
  History,
  Comments,
  Settings,
  initialPrefs,
  Loading,
  shipments,
  subjects,
  viewsForOrders,
  navGroups,
  type Page,
  type Order,
} from './Harbour';
export const orders = [
  { id: '4218', buyer: 'Mara Chen', status: 'Ready', amount: 184 },
  { id: '4217', buyer: 'Finn Park', status: 'In transit', amount: 72.5 },
  { id: '4216', buyer: 'Jo Silva', status: 'Ready', amount: 247.2 },
  { id: '4215', buyer: 'Rui Tan', status: 'Delivered', amount: 106 },
  { id: '4214', buyer: 'Sam Nolan', status: 'In transit', amount: 249 },
];
export const columns: DataColumn<(typeof orders)[number]>[] = [
  { id: 'order', label: 'Order', value: (r) => '#' + r.id, sortable: true },
  { id: 'buyer', label: 'Customer', value: (r) => r.buyer, sortable: true },
  {
    id: 'status',
    label: 'Delivery',
    value: (r) => r.status,
    status: (r) => (r.status === 'Delivered' ? 'success' : r.status === 'Ready' ? 'info' : 'warning'),
  },
  { id: 'amount', label: 'Total (USD)', value: (r) => r.amount, sortable: true, numeric: true, decimals: 2 },
];
export const events = [
  {
    id: 'sent',
    title: 'Pickup scheduled',
    detail: 'North Pier · Bay 2',
    dateTime: '2026-05-07T14:12',
    time: '7 May · 14:12',
    icon: 'calendar',
  },
  {
    id: 'packed',
    title: 'Packed by June Park',
    dateTime: '2026-05-07T13:46',
    time: '7 May · 13:46',
    icon: 'check',
  },
  { id: 'paid', title: 'Payment received', dateTime: '2026-05-06T19:20', time: '6 May · 19:20', icon: 'success' },
] as const;
export const stats = {
  title: 'Friday was the busiest shipping day',
  labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
  series: [{ name: 'Parcels', values: [26, 38, 34, 45, 61] }],
};
export const filters = [{ label: 'Delivery', options: ['Ready', 'In transit', 'Delivered'] }];
export const views = [{ name: 'Awaiting pickup', value: { Delivery: 'Ready' } }];
export const commands: Command[] = [
  { id: 'Settings', label: 'Notifications', group: 'Workspace' },
  { id: 'Wizard', label: 'Set up dispatch', group: 'Workspace' },
  { id: 'Overview', label: 'Overview', group: 'Workspace' },
  { id: 'Collection', label: 'Orders', group: 'Workspace', shortcut: '↵' },
  { id: 'Inbox', label: 'Inbox', group: 'Workspace' },
  ...orders.map((o) => ({ id: o.id, label: 'Order #' + o.id + ' · ' + o.buyer, group: 'Orders' })),
];
export const states = [
  'Ready',
  'Loading',
  'Empty',
  'No results',
  'Partial',
  'Error',
  'Offline',
  'No permission',
  'Busy',
];
export const controls = { state: { control: 'select', options: states } };
const emptyCopy = {
  Overview: [
    'Your dispatch board',
    'Set up a pickup location to start tracking daily shipments.',
    'Set up dispatch',
  ],
  Collection: ['No orders yet', 'Create your first dispatch to track packing and delivery here.', 'New dispatch'],
  Detail: [
    'No order selected',
    'Choose an order to see its customer, payment and pickup history.',
    'Browse orders',
  ],
  Inbox: [
    'No conversations yet',
    'Questions about deliveries arrive here. Choose how to receive alerts.',
    'Set up alerts',
  ],
  Editor: ['No delivery instructions', 'Write the first note for the driver.', 'Start writing'],
  Settings: ['No alerts configured', 'Choose which changes should trigger a notification.', 'Choose alerts'],
  Wizard: ['Set up your first pickup', 'Choose a location, then decide who gets reminders.', 'Get started'],
} as const;
const regions = {
  Overview: 'daily totals',
  Collection: 'order totals',
  Detail: 'payment history',
  Inbox: 'attachments',
  Editor: 'order details',
  Settings: 'weekly report',
  Wizard: 'saved locations',
};
interface Route {
  page?: Page;
  id?: string;
  filter?: FilterValues;
  sort?: SortDescriptor;
  selected?: string[];
  expanded?: string[];
  tab?: string;
  step?: number;
  message?: string;
  palette?: boolean;
  view?: string;
  query?: string;
  week?: string;
}
function route(): Route {
  try {
    return JSON.parse(decodeURIComponent(location.hash.slice(1))) ?? {};
  } catch {
    return {};
  }
}

export const steps = [{ label: 'Pickup' }, { label: 'Updates' }, { label: 'Review' }];
const destinations = navGroups.flatMap<readonly [string, string, Page]>((group) => group.items);
const inboxCommands: Command[] = destinations.map(([label]) => ({ id: label, label, group: 'Workspace' }));
const dispatchSteps = [
  { label: 'Order' },
  { label: 'Pickup' },
  { label: 'Service' },
  { label: 'Updates' },
  { label: 'Review' },
];
const orderFilters = [
  ...filters,
  { label: 'Site', options: ['North Pier', 'East Depot'] },
  { label: 'Channel', options: ['Online', 'Retail'] },
  { label: 'Service', options: ['Standard', 'Express'] },
];
const columnsForOrders: DataColumn<Order>[] = [
  columns[0]!,
  columns[1]!,
  { id: 'date', label: 'Placed', sortable: true, value: (r) => r.date, minWidth: 100 },
  { id: 'service', label: 'Service', value: (r) => r.service, minWidth: 120 },
  columns[2]!,
  columns[3]!,
];
const mail = [
  'Could the driver come after three tomorrow? Reception will be closed over lunch, and I want to make sure someone is there to sign.',
  'Please check the unit number before dispatch. We moved upstairs to #03-12 last week.',
  'Could you send me a copy of the paid invoice for our accounts team?',
  'Our building has a new entry code. Please call the concierge before dropping off the parcel.',
  'The tote is larger than I expected. Can you email me a prepaid label?',
  'I will be away until Monday. Can you keep the parcel at the depot until then?',
  'Please use the loading entrance on River Street. The main doors are closed for repairs.',
  'My package arrived without a packing slip. Can you send a digital copy?',
  'I placed another order this morning. Can both parcels go out together?',
  'Is there a locker near the station that can take a large parcel?',
  'Could you move my pickup to Friday morning? I will be at the office until noon.',
  'The number on my order is out of date. Can the driver use my office line instead?',
  'This is a gift for a client. Can you ask someone to sign for it?',
  'Will the box fit in a bicycle basket? I am collecting it after work.',
  'Tracking has been on the same scan since Monday. Could you check with the depot?',
  'What time does the pickup counter close on Friday?',
  'The outer box was torn when it arrived. Can you send a replacement box for the return?',
  'The front desk has no record of this delivery. Could you send the signed receipt?',
  'Can I pick up my order on Saturday instead of Friday?',
  'Can I upgrade to express delivery before the parcel leaves the warehouse?',
  'Can you send the tote now and the remaining items when they arrive?',
  'Please put our company name on the invoice and send a revised copy.',
  'Please leave the parcel with reception on level two. They can sign on my behalf.',
  'The courier collected my return yesterday. Has it reached the warehouse yet?',
];
const unmatched: Record<Page, [string, string]> = {
  Overview: ['No dispatches at North Pier this week', 'Include all locations and dates.'],
  Collection: ['No orders for North Pier · Online', 'Try every location and sales channel.'],
  Detail: ['No activity for “Return”', 'Show the full history of this order.'],
  Inbox: ['No unread conversations about returns', 'Search all conversations.'],
  Editor: ['No instructions for “Locker”', 'Show all delivery instructions.'],
  Settings: ['No alerts for “Billing”', 'Show all notification settings.'],
  Wizard: ['No ready orders at East Depot', 'Include all pickup locations.'],
};
const initialNote =
  'Please call reception ten minutes before arrival. Leave the parcel at the front desk on level 3 and ask for a signature.';
const initialDelivery = { location: 'North Pier', service: 'Standard', updates: true };
export function Workspace({ page, state = 'Ready' }: { page: Page; state?: string }) {
  const [url, setUrl] = useState(route);
  const wizardOrders = useRef(
    [
      shipments.find((s) => s.id === url.id) ?? shipments[0]!,
      ...shipments.filter((s) => s.status === 'Ready' && s.id !== (url.id ?? shipments[0]!.id)),
    ].slice(0, 5),
  );
  const [recovered, recover] = useState(false);
  const [notice, say] = useState('');
  const [shipped, ship] = useState<string[]>([]);
  const [scheduled, schedule] = useState<string>();
  const [previous, undo] = useState<string[]>();
  const [done, resolve] = useState<string[]>([]);
  const [lastMessage, rememberMessage] = useState<string>();
  const [draft, edit] = useState(initialNote);
  const [saved, save] = useState(initialNote);
  const [savedOptions, storeOptions] = useState({ handoff: 'desk', sign: true, call: true });
  const [options, configure] = useState(savedOptions);
  const clean = draft === saved && options === savedOptions;
  const [delivery, setDelivery] = useState(initialDelivery);
  const [prefs, setPrefs] = useState(initialPrefs);
  const [savedPrefs, savePrefs] = useState(initialPrefs);
  const [comments, comment] = useState<Record<string, string[]>>({});
  const [reply, write] = useState('');
  const [sent, send] = useState<Record<string, string>>({});
  const heading = useRef<HTMLDivElement>(null);
  const undoButton = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (previous) undoButton.current?.focus();
  }, [previous]);
  useEffect(() => {
    const read = () => setUrl(route());
    window.addEventListener('popstate', read);
    return () => window.removeEventListener('popstate', read);
  }, []);
  useEffect(() => {
    recover(false);
    say('');
  }, [state]);
  const mode = recovered ? 'Ready' : state;
  const busy = mode === 'Busy';
  const current = url.page && Object.hasOwn(names, url.page) ? url.page : page;
  const all = shipments.map((o) => (shipped.includes(o.id) ? { ...o, status: 'In transit' } : o));
  const order = all.find((o) => o.id === url.id) ?? all[0]!;
  const title = current === 'Detail' ? 'Order #' + order.id : names[current];
  const week = url.week ?? 'This week';
  const section =
    navGroups.find((group) => group.items.some(([label]) => label === (url.view ?? names[current])))?.label ??
    'Orders';
  useEffect(() => {
    document.title = title + ' · ' + section + ' · Harbour';
  }, [title, section]);
  function go(patch: Route, replace = false) {
    const next = replace ? patch : { ...url, ...patch };
    history.pushState(null, '', '#' + encodeURIComponent(JSON.stringify(next)));
    setUrl(next);
    if (replace) {
      if (patch.page === 'Wizard') {
        const first = all.find((s) => s.id === patch.id) ?? all[0]!;
        wizardOrders.current = [first, ...all.filter((r) => r.id !== first.id && r.status === 'Ready')].slice(
          0,
          5,
        );
      }
      say('');
      recover(true);
      undo(undefined);
      requestAnimationFrame(() => {
        heading.current?.querySelector('header')?.focus({ preventScroll: true });
        heading.current?.scrollTo(0, 0);
        heading.current?.parentElement?.scrollTo(0, 0);
      });
    }
  }
  function open(id: string) {
    go({ page: 'Detail', id }, true);
  }
  function navigate(label: string) {
    const item = destinations.find(([name]) => name === label);
    if (!item) {
      open(label);
      return;
    }
    if (item[2] === 'Collection' && label !== 'Orders') {
      const filter: FilterValues =
        label === 'East Depot' ? { Site: label } : { Delivery: label === 'Ready for pickup' ? 'Ready' : label };
      go({ page: 'Collection', view: label, filter }, true);
    } else go({ page: item[2], view: label }, true);
  }
  const filter: FilterValues = url.filter ?? viewsForOrders[0]!.value;
  const visible = all.filter(
    (r) =>
      (!filter.Delivery || r.status === filter.Delivery) &&
      (!filter.Site || r.site === filter.Site) &&
      (!filter.Channel || r.channel === filter.Channel) &&
      (!filter.Service || r.service === filter.Service) &&
      ('#' + r.id + ' ' + r.buyer).toLowerCase().includes(url.query?.trim().toLowerCase() ?? ''),
  );
  const active = subjects.filter((m) => !done.includes(m));
  const message = active.find((m) => m === url.message) ?? active[0];
  const mid = subjects.indexOf(message ?? '');
  const related = all[mid] ?? order;
  const step = Math.min(dispatchSteps.length - 1, Math.max(0, url.step ?? 0));
  function primary(label: string, action: () => void) {
    return (
      <Button variant="solid" isPending={busy} onPress={action}>
        {label}
      </Button>
    );
  }
  function restore() {
    recover(true);
    say('Workspace ready');
  }
  function dispatch(ids: string[]) {
    undo(shipped);
    ship([...new Set([...shipped, ...ids])]);
    go({ selected: [] });
    say(ids.length + ' marked in transit');
  }
  const failed =
    mode === 'Partial' ? (
      <ErrorState
        title={'Couldn’t load ' + regions[current]}
        action={<Button onPress={restore}>Try again</Button>}
      >
        Your changes are safe. Check your connection and try again.
      </ErrorState>
    ) : null;
  const activity = (
    <Panel title="Status history">
      <History order={order} />
    </Panel>
  );
  const notes = (
    <Panel title="Team comments">
      <Comments
        key={order.id}
        comments={comments[order.id] ?? []}
        post={(body) => {
          comment({ ...comments, [order.id]: [...(comments[order.id] ?? []), body] });
          say('Comment posted');
        }}
      />
    </Panel>
  );
  let content: ReactNode;
  let action: ReactNode;
  let meta: ReactNode;
  let status: ReactNode;
  switch (current) {
    case 'Overview':
      meta = <StableLabel alternate="27 April – 3 May · All locations">
        {(week === 'This week' ? '4–10 May' : '27 April – 3 May') + ' · All locations'}
      </StableLabel>;
      action = primary('New dispatch', () => navigate('New dispatch'));
      content = <Overview week={week} selectWeek={(week) => go({ week })} open={open} failed={failed} />;
      break;
    case 'Collection':
      meta = 'Dispatch queue · May 2026';
      action = primary('New dispatch', () => navigate('New dispatch'));
      content = (
        <>
          <FilterBar
            filters={orderFilters}
            views={viewsForOrders}
            value={filter}
            onChange={(filter) => go({ filter, view: 'Orders', selected: [] })}
          >
            <SearchField
              aria-label="Search orders"
              placeholder="Order or customer"
              value={url.query ?? ''}
              onChange={(query) => go({ query, selected: [] })}
            />
          </FilterBar>
          {failed}
          <DataGrid
            label="orders"
            density="compact"
            rows={visible}
            columns={failed ? columnsForOrders.slice(0, -1) : columnsForOrders}
            pinned
            sort={url.sort}
            onSortChange={(sort) => go({ sort })}
            selectedIds={new Set(url.selected)}
            onSelectionChange={(ids) => go({ selected: [...ids] })}
            expandedIds={new Set(url.expanded)}
            onExpandedChange={(ids) => go({ expanded: [...ids] })}
            filterSummary={[url.query, ...Object.values(filter)].filter(Boolean).join(' · ')}
            onClearFilters={() => go({ filter: {}, query: '', view: 'Orders' })}
            details={(row) => (
              <Button size="small" onPress={() => open(row.id)}>
                Open order
              </Button>
            )}
            bulkActions={(ids) => <Button onPress={() => dispatch([...ids])}>Mark in transit</Button>}
          />
        </>
      );
      break;
    case 'Detail':
      meta =
        (scheduled === order.id ? 'Pickup scheduled · ' : '') +
        'Placed ' +
        order.date +
        ' 2026 · ' +
        order.channel +
        ' · ' +
        order.site;
      status = <Badge tone={order.status === 'Delivered' ? 'success' : 'info'}>{order.status}</Badge>;
      action = (
        <>
          {order.status === 'Ready'
            ? primary('Dispatch order', () => dispatch([order.id]))
            : primary('View shipment', () => go({ tab: 'history' }))}
          <MenuTrigger>
            <Button iconOnly aria-label="Order actions">
              <Icon name="more" />
            </Button>
            <Popover>
              <Menu aria-label="Order actions">
                <MenuItem onAction={() => go({ page: 'Editor', id: order.id }, true)}>Edit dispatch note</MenuItem>
                <MenuItem onAction={() => go({ tab: 'comments' })}>View comments</MenuItem>
                <MenuItem onAction={() => go({ page: 'Wizard', id: order.id }, true)}>Schedule pickup</MenuItem>
              </Menu>
            </Popover>
          </MenuTrigger>
        </>
      );
      content = (
        <Tabs selectedKey={url.tab ?? 'summary'} onSelectionChange={(tab) => go({ tab: String(tab) })}>
          <TabList aria-label="Order sections">
            <Tab id="summary">Summary</Tab>
            <Tab id="history">History</Tab>
            <Tab id="comments">Comments</Tab>
          </TabList>
          <TabPanel id="summary">
            <Grid className="Harbour-columns">
              <Stack gap="lg">
                <Panel title="Line items" action={<Badge>4 units</Badge>}>
                  {failed ?? <Items order={order} />}
                </Panel>
                <Panel
                  title="Dispatch note"
                  action={
                    <Button
                      size="small"
                      variant="ghost"
                      onPress={() => go({ page: 'Editor', id: order.id }, true)}
                    >
                      Edit
                    </Button>
                  }
                >
                  <Text role="callout">{saved}</Text>
                </Panel>
                {notes}
                {activity}
              </Stack>
              <OrderProperties order={order} />
            </Grid>
          </TabPanel>
          <TabPanel id="history">{activity}</TabPanel>
          <TabPanel id="comments">{notes}</TabPanel>
        </Tabs>
      );
      break;
    case 'Inbox':
      meta = active.length + ' open conversations · Customer care';
      content = (
        <SplitPane
          label="Conversations"
          storageKey="harbour-conversations"
          defaultSize={34}
          primary={
            <List
              aria-label="Conversations"
              selectionMode="single"
              selectionBehavior="replace"
              selectedKeys={message ? [message] : []}
              onSelectionChange={(ids) => {
                if (ids !== 'all' && ids.size) {
                  go({ message: String([...ids][0]) });
                  write('');
                  say('');
                }
              }}
            >
              {active.map((m) => {
                const i = subjects.indexOf(m);
                return (
                  <ListItem key={m} id={m} textValue={m}>
                    <Stack gap="xs">
                      <Inline justify="between">
                        <Text role="footnote" tone="secondary">
                          {all[i]!.buyer}
                        </Text>
                        <Text role="caption" numeric>
                          {i < 7
                            ? '1' + (4 - Math.floor(i / 3)) + ':' + String(54 - i * 7).padStart(2, '0')
                            : '7 May'}
                        </Text>
                      </Inline>
                      <Text role="headline">{m}</Text>
                      <Inline>
                        <Text role="footnote" tone="secondary">
                          #{all[i]!.id}
                        </Text>
                        {i % 3 === 0 ? (
                          <Badge tone="warning">Priority</Badge>
                        ) : i % 2 === 1 ? (
                          <Badge>Unread</Badge>
                        ) : null}
                      </Inline>
                    </Stack>
                  </ListItem>
                );
              })}
            </List>
          }
        >
          {message ? (
            <Stack gap="lg">
              <Inline justify="between">
                <Heading role="title3">{message}</Heading>
                {primary('Resolve', () => {
                  rememberMessage(message);
                  resolve([...done, message]);
                  go({ message: active.find((m) => m !== message) });
                  say('Resolved · ' + message);
                  write('');
                  requestAnimationFrame(() =>
                    heading.current?.querySelector<HTMLElement>('[role=row][aria-selected=true]')?.focus(),
                  );
                })}
              </Inline>
              <Divider />
              <Inline wrap={false}>
                <Avatar name={related.buyer} decorative />
                <Stack gap="xxs">
                  <Text role="headline">{related.buyer}</Text>
                  <Text role="footnote" tone="secondary">
                    {related.date} · Customer email
                  </Text>
                </Stack>
              </Inline>
              <Text>{mail[mid]}</Text>
              {failed ?? (
                <Surface padding="md">
                  <Inline justify="between">
                    <Stack>
                      <Text role="headline">Order #{related.id}</Text>
                      <Text role="footnote" tone="secondary">
                        {related.service} · {related.site} · {related.status}
                      </Text>
                    </Stack>
                    <Button size="small" onPress={() => open(related.id)}>
                      Open order
                    </Button>
                  </Inline>
                </Surface>
              )}
              {sent[message] && <Text>June Park · {sent[message]}</Text>}
              <TextField
                label={'Reply to ' + related.buyer}
                value={reply}
                onChange={write}
                placeholder="Write a reply…"
                rows={5}
              />
              <Inline>
                <Button
                  isDisabled={!reply.trim()}
                  onPress={() => {
                    send({ ...sent, [message]: reply });
                    write('');
                    say('Reply sent');
                  }}
                >
                  Send reply
                </Button>
              </Inline>
            </Stack>
          ) : (
            <EmptyState title="All caught up" />
          )}
        </SplitPane>
      );
      break;
    case 'Editor':
      meta = 'Order #' + order.id + ' · ' + order.buyer;
      status = <Badge tone={clean ? 'success' : 'info'}><StableLabel alternate={clean ? 'Unsaved' : 'Saved'}>{clean ? 'Saved' : 'Unsaved'}</StableLabel></Badge>;
      action = (
        <>
          <Button onPress={() => open(order.id)}>View order</Button>
          {primary('Save note', () => {
            save(draft);
            storeOptions(options);
            say('Dispatch note saved');
          })}
        </>
      );
      content = (
        <Grid className="Harbour-columns">
          <Surface variant="raised" className="Harbour-paper">
            <Stack gap="xl">
              <Inline justify="between">
                <Inline>
                  <Icon name="layers" />
                  <Text role="headline">Harbour</Text>
                </Inline>
                <Text role="footnote" mono>
                  HB-{order.id}-SG
                </Text>
              </Inline>
              <Divider />
              <Stack>
                <Heading role="title3">Delivery instructions</Heading>
                <Text tone="secondary">{order.buyer} · 18 Orchard Road, #03-12</Text>
              </Stack>
              <TextField
                label="Note for the driver"
                rows={7}
                value={draft}
                onChange={(v) => {
                  edit(v);
                  say('');
                }}
                description={draft.length + ' characters · Included on the delivery slip'}
              />
              <Divider className="Harbour-rule" />
              <Items order={order} />
            </Stack>
          </Surface>
          <Stack gap="lg">
            <Panel title="Delivery options">
              <RadioGroup
                label="Handoff"
                value={options.handoff}
                onChange={(handoff) => configure({ ...options, handoff })}
              >
                <Radio value="desk">Reception desk</Radio>
                <Radio value="door">At the door</Radio>
                <Radio value="locker">Parcel locker</Radio>
              </RadioGroup>
              <Divider className="Harbour-rule" />
              <Switch isSelected={options.sign} onChange={(sign) => configure({ ...options, sign })}>
                Require signature
              </Switch>
              <Switch isSelected={options.call} onChange={(call) => configure({ ...options, call })}>
                Call on arrival
              </Switch>
            </Panel>
            <Panel title="Shipment">
              {failed ?? (
                <PropertyList
                  items={[
                    { label: 'Origin', value: order.site },
                    { label: 'Service', value: order.service },
                    { label: 'Weight', value: '2.4 kg' },
                    { label: 'Pieces', value: '4' },
                    { label: 'Courier', value: 'Pioneer Express' },
                  ]}
                />
              )}
            </Panel>
          </Stack>
        </Grid>
      );
      break;
    case 'Settings':
      meta = 'Manage email alerts for June Park · june.park@example.com';
      status = prefs !== savedPrefs ? <Badge tone="info">Unsaved changes</Badge> : null;
      content = (
        <>
          <Settings
            value={prefs}
            set={(next) => {
              setPrefs(next);
              say('');
            }}
            failed={failed}
          />
          <Inline className="Harbour-submit">
            {primary('Save settings', () => {
              savePrefs(prefs);
              say('Notification settings saved');
            })}
            <Button
              onPress={() => {
                setPrefs(initialPrefs);
                say('Restored defaults');
              }}
            >
              Restore defaults
            </Button>
          </Inline>
        </>
      );
      break;
    case 'Wizard':
      meta = 'Step ' + (step + 1) + ' of 5 · ' + dispatchSteps[step]!.label;
      content = (
        <Grid className="Harbour-columns">
          <Surface>
            <Wizard
              steps={dispatchSteps.map((s, i) => ({ ...s, complete: i < step }))}
              current={step}
              onBack={() => go({ step: step - 1 })}
              isPending={busy}
              finishLabel="Schedule pickup"
              onContinue={() =>
                step === 4
                  ? (() => {
                      schedule(order.id);
                      open(order.id);
                      say('Pickup scheduled · ' + delivery.location);
                    })()
                  : go({ step: step + 1 })
              }
            >
              {step === 0 ? (
                <RadioGroup
                  label="Which order should we dispatch?"
                  value={order.id}
                  onChange={(id) => go({ id })}
                  variant="card"
                >
                  {wizardOrders.current.map((r) => (
                    <Radio
                      key={r.id}
                      value={r.id}
                      description={r.site + ' · 4 units · USD ' + r.amount.toFixed(2)}
                    >
                      #{r.id} · {r.buyer}
                    </Radio>
                  ))}
                </RadioGroup>
              ) : step === 1 ? (
                <RadioGroup
                  label="Where should the courier collect?"
                  value={delivery.location}
                  onChange={(location) => setDelivery({ ...delivery, location })}
                  variant="card"
                >
                  <Radio value="North Pier" description="Bay 2 · Today, 16:00–17:00">
                    North Pier
                  </Radio>
                  <Radio value="East Depot" description="Dock 1 · Tomorrow, 08:00–09:00">
                    East Depot
                  </Radio>
                </RadioGroup>
              ) : step === 2 ? (
                <RadioGroup
                  label="Choose a delivery service"
                  value={delivery.service}
                  onChange={(service) => setDelivery({ ...delivery, service })}
                  variant="card"
                >
                  <Radio value="Standard" description="2–3 business days · Included">
                    Standard
                  </Radio>
                  <Radio value="Express" description="Next business day · USD 8.00">
                    Express
                  </Radio>
                </RadioGroup>
              ) : step === 3 ? (
                <Switch
                  isSelected={delivery.updates}
                  onChange={(updates) => setDelivery({ ...delivery, updates })}
                >
                  Email tracking updates to {order.buyer}
                </Switch>
              ) : (
                <Stack gap="lg">
                  <Heading role="title3">Review order #{order.id}</Heading>
                  <Items order={order} />
                  <Text>{saved}</Text>
                </Stack>
              )}
            </Wizard>
          </Surface>
          <Stack gap="lg">
            <Panel title="Dispatch summary">
              <PropertyList
                items={[
                  { label: 'Order', value: '#' + order.id },
                  { label: 'Customer', value: order.buyer },
                  { label: 'Pickup', value: delivery.location },
                  { label: 'Service', value: delivery.service },
                  { label: 'Updates', value: delivery.updates ? 'Email' : 'Off' },
                  { label: 'Fee', value: delivery.service === 'Express' ? 'USD 8.00' : 'Included' },
                ]}
              />
            </Panel>
            {failed ?? (
              <Panel plain title="Courier window">
                <Text role="callout">
                  {delivery.location === 'North Pier'
                    ? 'Today, 16:00–17:00 · Bay 2'
                    : 'Tomorrow, 08:00–09:00 · Dock 1'}
                </Text>
              </Panel>
            )}
          </Stack>
        </Grid>
      );
  }

  const blocked = ['Error', 'Empty', 'No results', 'No permission', 'Loading'].includes(mode);
  if (mode === 'Error')
    content = (
      <ErrorState title={'Couldn’t load ' + title} action={<Button onPress={restore}>Try again</Button>}>
        The connection timed out. Your saved changes are safe.
      </ErrorState>
    );
  if (mode === 'Empty') {
    const [name, help, verb] = emptyCopy[current];
    content = (
      <EmptyState
        title={name}
        action={
          <Button
            variant="solid"
            onPress={() => {
              if (current === 'Overview' || current === 'Collection') navigate('New dispatch');
              else if (current === 'Detail') navigate('Orders');
              else if (current === 'Inbox') navigate('Notifications');
              else {
                if (current === 'Editor') edit('');
                restore();
              }
            }}
          >
            {verb}
          </Button>
        }
      >
        {help}
      </EmptyState>
    );
  }
  if (mode === 'No results')
    content = (
      <EmptyState
        title={unmatched[current][0]}
        action={
          <Button
            onPress={() => {
              go({ filter: {}, query: '' });
              restore();
            }}
          >
            Clear all
          </Button>
        }
      >
        {unmatched[current][1]}
      </EmptyState>
    );
  if (mode === 'No permission')
    content = (
      <PermissionState title={title + ' is restricted'}>
        Ask your store administrator for access to {title.toLowerCase()}.
      </PermissionState>
    );
  if (mode === 'Loading') content = <Loading page={current} />;
  const here = url.view ?? (current === 'Detail' ? 'Order history' : title);
  return (
    <AppShell
      className="Harbour"
      sidebar={<Navigation current={here} count={active.length} onNavigate={navigate} />}
    >
      <Inline className="Harbour-top" justify="between">
        <Breadcrumbs aria-label="Location">
          <Breadcrumb>
            <Link onPress={() => navigate('Overview')}>Harbour</Link>
          </Breadcrumb>
          {(current === 'Detail' || current === 'Editor' || current === 'Wizard') && (
            <Breadcrumb>
              <Link onPress={() => navigate('Orders')}>Orders</Link>
            </Breadcrumb>
          )}
          <Breadcrumb>
            <Link>{title}</Link>
          </Breadcrumb>
        </Breadcrumbs>
        <Text role="headline" className="Harbour-mobile">
          Harbour
        </Text>
        <CommandPalette trigger shortcut
          commands={[
            ...inboxCommands,
            ...all.map((o) => ({ id: o.id, label: 'Order #' + o.id + ' · ' + o.buyer, group: 'Orders' })),
          ]}
          recent={['Inbox', 'Orders']}
          isOpen={!!url.palette}
          onOpenChange={(palette) => go({ palette })}
          onSelect={(c) => navigate(c.id)}
        />
      </Inline>
      <Stack className="Harbour-page" gap="xl" ref={heading}>
        <PageHeader
          tabIndex={-1}
          aria-label={title}
          title={title}
          actions={blocked ? null : action}
          meta={!blocked && meta}
          status={!blocked && status}
        />
        <Inline role="status" style={notice ? undefined : { position: 'absolute' }}>
          {notice}
          {previous && notice && (
            <Button
              ref={undoButton}
              size="small"
              onPress={() => {
                ship(previous);
                undo(undefined);
                say('Delivery restored');
                heading.current?.querySelector('header')?.focus();
              }}
            >
              Undo
            </Button>
          )}
          {current === 'Inbox' && lastMessage && notice.startsWith('Resolved') && (
            <Button
              size="small"
              onPress={() => {
                resolve(done.filter((m) => m !== lastMessage));
                go({ message: lastMessage });
                rememberMessage(undefined);
                say('Conversation restored');
              }}
            >
              Undo
            </Button>
          )}
        </Inline>
        {mode === 'Offline' && (
          <OfflineNotice age="12 minutes ago" action={<Button onPress={restore}>Reconnect</Button>} />
        )}
        {blocked && mode !== 'Loading' ? <Surface className="Harbour-empty">{content}</Surface> : content}
      </Stack>
    </AppShell>
  );
}
