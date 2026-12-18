'use client';
import { useState, type ReactNode } from 'react';
import {
  Stack,
  Inline,
  Grid,
  Surface,
  Heading,
  Text,
  Icon,
  Button,
  Avatar,
  Sidebar,
  SidebarItem,
  Divider,
  BarChart,
  StatCard,
  Timeline,
  PropertyList,
  Table,
  TableBody,
  TableHeader,
  Row,
  Cell,
  Column,
  TextField,
  Switch,
  Wizard,
  SegmentedControl,
  Segment,
  Badge,
  Skeleton,
  type IconName,
} from '../index';
import './Harbour.css';

export const names = {
  Overview: 'Overview',
  Collection: 'Orders',
  Detail: 'Order',
  Inbox: 'Inbox',
  Editor: 'Dispatch note',
  Settings: 'Notifications',
  Wizard: 'New dispatch',
};
export type Page = keyof typeof names;
export const subjects = [
  'Change collection time',
  'Confirm delivery address',
  'Send a receipt',
  'Update the gate code',
  'Request a return label',
  'Hold at the depot',
  'Add delivery instructions',
  'Missing packing slip',
  'Combine two shipments',
  'Check locker availability',
  'Reschedule a pickup',
  'Change the contact number',
  'Add signature service',
  'Confirm parcel size',
  'Where is my order?',
  'Store collection hours',
  'Replace a damaged box',
  'Request delivery proof',
  'Collect on Saturday',
  'Change delivery service',
  'Split the shipment',
  'Correct the invoice',
  'Delivery to reception',
  'Return pickup status',
];
const customers = [
  'Mara Chen',
  'Finn Park',
  'Jo Silva',
  'Rui Tan',
  'Sam Nolan',
  'Anika Shah',
  'James Wu',
  'Alex Lim',
  'Min Seo',
  'Lena Garcia',
  'Dina Rahim',
  'Mika Ito',
  'Jess Wong',
  'Kai Costa',
  'Liam Shaw',
  'Ella Reid',
  'Mia Evans',
  'Amir Ali',
  'Adam King',
  'Sarah Lin',
  'Noah Lee',
  'Noor Khan',
  'Lucas Young',
  'Zoe Blake',
  'Nina Roy',
  'Felix Grant',
  'Isaac Bell',
  'Rachel Sim',
  'Hana Kim',
  'Mark Ong',
  'Vera Ruiz',
  'Claire Day',
  'Neil Cooper',
  'Inez Hall',
  'Sofia Chan',
  'Lucy Dean',
  'Ravi Rao',
  'Aisha Tan',
  'Jamie Collins',
  'Jules Low',
  'Sasha Cruz',
  'Yuna Sato',
];
export const shipments = customers.map((buyer, i) => ({
  id: String(4218 - i),
  buyer,
  amount: [184, 72.5, 247.2, 106, 249, 63.8, 144, 98.4, 112, 58.6, 202.8, 168.5][i % 12]! + Math.floor(i / 12) * 6,
  status: ['Ready', 'In transit', 'Ready', 'Delivered', 'In transit', 'Delivered', 'Packing'][i % 7]!,
  date: 8 - Math.floor(i / 8) + ' May',
  service: i % 3 === 1 ? 'Express' : 'Standard',
  site: i < 34 ? 'North Pier' : 'East Depot',
  channel: i < 29 || i > 35 ? 'Online' : 'Retail',
}));
export type Order = (typeof shipments)[number];
export const viewsForOrders: { name: string; value: Record<string, string> }[] = [
  { name: 'Online · North Pier', value: { Site: 'North Pier', Channel: 'Online' } },
  { name: 'Express pickup', value: { Service: 'Express', Delivery: 'Ready' } },
  { name: 'Retail orders', value: { Channel: 'Retail' } },
];
export const navGroups = [
  {
    label: 'Workspace',
    items: [
      ['Overview', 'grid', 'Overview'],
      ['Inbox', 'inbox', 'Inbox'],
      ['Orders', 'package', 'Collection'],
      ['New dispatch', 'truck', 'Wizard'],
    ],
  },
  {
    label: 'Saved views',
    items: [
      ['Ready for pickup', 'clock', 'Collection'],
      ['In transit', 'globe', 'Collection'],
      ['Delivered', 'check', 'Collection'],
      ['East Depot', 'warehouse', 'Collection'],
    ],
  },
  {
    label: 'Manage',
    items: [
      ['Dispatch note', 'edit', 'Editor'],
      ['Notifications', 'settings', 'Settings'],
      ['Order history', 'file', 'Detail'],
    ],
  },
] as const;

export function Navigation({
  current,
  onNavigate,
  count,
}: {
  current: string;
  onNavigate: (label: string) => void;
  count: number;
}) {
  return (
    <Sidebar className="Harbour-nav" aria-label="Harbour">
      <Inline className="Harbour-brand">
        <Icon name="layers" size="large" />
        <Text role="title3">Harbour</Text>
      </Inline>
      {navGroups.map((group) => (
        <Stack gap="xxs" key={group.label}>
          <Text role="overline" tone="secondary">
            {group.label}
          </Text>
          {group.items.map(([label, icon]) => (
            <SidebarItem key={label} isCurrent={label === current} onPress={() => onNavigate(label)}>
              <Icon name={icon} />
              {label}
              {label === 'Inbox' && <Badge style={{ marginInlineStart: 'auto' }}>{count}</Badge>}
            </SidebarItem>
          ))}
        </Stack>
      ))}
      <Stack className="Harbour-account">
        <Divider />
        <Inline wrap={false}>
          <Avatar name="June Park" decorative />
          <Stack gap="none">
            <Text role="headline">June Park</Text>
            <Text role="footnote" tone="secondary">
              Operations lead
            </Text>
          </Stack>
        </Inline>
      </Stack>
    </Sidebar>
  );
}

export function Panel({
  title,
  action,
  children,
  plain = false,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  plain?: boolean;
}) {
  const body = (
    <Stack gap="md">
      <Inline justify="between" align="center">
        <Heading role="title3">{title}</Heading>
        {action}
      </Inline>
      <Divider className="Harbour-rule" />
      {children}
    </Stack>
  );
  return plain ? body : <Surface className="Harbour-panel">{body}</Surface>;
}
function Trend({ values }: { values: number[] }) {
  const min = Math.min(...values),
    span = Math.max(1, Math.max(...values) - min);
  return (
    <svg className="Harbour-trend" viewBox="0 0 150 26" preserveAspectRatio="none" aria-hidden="true">
      <polyline
        vectorEffect="non-scaling-stroke"
        points={values
          .map((v, i) => (i * 150) / (values.length - 1) + ',' + (23 - ((v - min) / span) * 20))
          .join(' ')}
        fill="none"
        stroke="var(--able-color-accent)"
        strokeWidth="2"
      />
    </svg>
  );
}
const trends = [
  [4, 7, 6, 11, 8, 9, 13, 9, 12, 12, 16, 14, 18, 20],
  [16, 14, 18, 22, 19, 18, 24, 20, 26, 25, 23, 27, 26, 29],
  [15, 18, 15, 14, 12, 15, 11, 13, 12, 10, 8, 11, 7, 6],
  [12, 11, 8, 10, 11, 6, 9, 7, 6, 7, 4, 5, 4, 2],
];
const activity = [
  ['Dispatch batch closed', 'June Park · 14:42', 'check'],
  ['Courier arrived at bay 2', 'North Pier · 14:12', 'truck'],
  ['12 orders packed', 'Kai Wong · 13:46', 'package'],
  ['Return #R108 approved', 'June Park · 12:28', 'return'],
  ['Stock received', 'East Depot · 11:10', 'warehouse'],
] as const;
export function Overview({
  week,
  selectWeek,
  open,
  failed,
}: {
  week: string;
  selectWeek: (w: string) => void;
  open: (id: string) => void;
  failed?: ReactNode;
}) {
  const prior = week === 'Previous week';
  const values = prior ? [34, 31, 48, 39, 45, 27, 35] : [38, 46, 41, 53, 61, 32, 27];
  const metrics = [
    ['Parcels shipped', String(values.reduce((a, b) => a + b)), undefined, '15.1%'],
    ['On time', prior ? '96.7' : '98.2', '%', '1.5 points'],
    ['Pickup wait', prior ? '17' : '14', 'min', '3 min'],
    ['Open exceptions', prior ? '8' : '5', undefined, '3 cases'],
  ] as const;
  return (
    <>
      <Grid className="Harbour-kpis" minColumnWidth="12rem" gap="md">
        {metrics.map(([label, value, unit, delta], i) => (
          <StatCard
            key={label}
            label={label}
            value={<span style={{ display: 'inline-block', minInlineSize: (value.length + 0.25) + 'ch' }}>{value}</span>}
            unit={unit}
            delta={{ direction: i < 2 ? 'up' : 'down', label: delta + ' vs prior week' }}
            sparkline={<Trend values={prior ? trends[i]!.slice(0, 8) : trends[i]!} />}
          />
        ))}
      </Grid>
      <Grid className="Harbour-columns" align="start">
        <Stack gap="xl">
          <Surface className="Harbour-volume">
            <Inline justify="between">
              <Heading role="title3">Dispatch volume</Heading>
              <SegmentedControl aria-label="Period" value={week} onChange={selectWeek} size="small">
                <Segment value="Previous week">Previous week</Segment>
                <Segment value="This week">This week</Segment>
              </SegmentedControl>
            </Inline>
            {failed ?? (
              <BarChart
                title={prior ? 'Wednesday led with 48 parcels' : 'Friday led with 61 parcels'}
                labels={['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']}
                series={[{ name: 'Parcels shipped', values }]}
              />
            )}
          </Surface>
          <Panel plain title="Needs attention" action={<Badge>5 orders</Badge>}>
            <Stack gap="md">
              {[
                'Customer requested a later pickup',
                'Confirm unit number before delivery',
                'Shipping label needs reprinting',
                'Waiting for a courier scan',
                'Verify the recipient’s phone number',
              ].map((issue, i) => (
                <Inline key={issue} wrap={false} justify="between">
                  <Inline wrap={false}>
                    <Icon name={i < 2 ? 'message' : 'clock'} />
                    <Stack gap="xxs">
                      <Text role="headline">{issue}</Text>
                      <Text role="footnote" tone="secondary">
                        {customers[i]} · {i < 2 ? 'Customer request' : 'Dispatch team'}
                      </Text>
                    </Stack>
                  </Inline>
                  <Button size="small" onPress={() => open(shipments[i]!.id)}>
                    #{shipments[i]!.id}
                  </Button>
                </Inline>
              ))}
            </Stack>
          </Panel>
        </Stack>
        <Stack gap="lg">
          <Panel title="Next pickup">
            <Stack gap="sm">
              <Text role="headline">North Pier · Bay 2</Text>
              <Text role="callout" tone="secondary">
                Today, 16:00–17:00
              </Text>
              <Inline justify="between">
                <Text role="callout">Awaiting handoff</Text>
                <Badge tone="info">12 parcels</Badge>
              </Inline>
            </Stack>
          </Panel>
          <Panel title="Recent activity">
            <Timeline
              events={activity.map(([title, time, icon], i) => ({
                id: String(i),
                title,
                time,
                icon,
                dateTime: '2026-05-08T' + time.slice(-5),
              }))}
            />
          </Panel>
        </Stack>
      </Grid>
    </>
  );
}
export function OrderProperties({ order }: { order: Order }) {
  return (
    <Stack gap="lg">
      <Panel title="Customer">
        <PropertyList
          items={[
            { label: 'Name', value: order.buyer },
            { label: 'Email', value: order.buyer.toLowerCase().replace(' ', '.') + '@example.com' },
            { label: 'Phone', value: '+65 8123 0456' },
            { label: 'Orders', value: '4 since 2024' },
          ]}
        />
      </Panel>
      <Panel title="Delivery">
        <PropertyList
          items={[
            { label: 'Service', value: order.service },
            { label: 'Origin', value: order.site },
            { label: 'Destination', value: '18 Orchard Road, #03-12, Singapore' },
            { label: 'Handoff', value: 'Reception desk' },
            { label: 'Tracking', value: 'HB-' + order.id + '-SG', copyValue: 'HB-' + order.id + '-SG' },
          ]}
        />
      </Panel>
      <Panel title="Payment">
        <PropertyList
          items={[
            { label: 'Method', value: 'Visa ·· 9042' },
            { label: 'Captured', value: order.date + ' · 09:14' },
            { label: 'Reference', value: 'PY-' + order.id, copyValue: 'PY-' + order.id },
          ]}
        />
      </Panel>
    </Stack>
  );
}
export function Items({ order }: { order: Order }) {
  const items = [
    ['Canvas tote', 2, order.amount * 0.25],
    ['Travel pouch', 1, order.amount * 0.3],
    ['Luggage tag', 1, order.amount * 0.2],
  ] as const;
  return (
    <Stack gap="md">
      <Table aria-label="Line items" dense className="Harbour-items">
        <TableHeader>
          <Column isRowHeader>Item</Column>
          <Column>Qty</Column>
          <Column>USD</Column>
        </TableHeader>
        <TableBody>
          {items.map(([name, n, price]) => (
            <Row key={name} id={name} textValue={name}>
              <Cell>{name}</Cell>
              <Cell>{n}</Cell>
              <Cell>{(price * n).toFixed(2)}</Cell>
            </Row>
          ))}
        </TableBody>
      </Table>
      <Inline justify="between">
        <Text role="headline">Paid in full</Text>
        <Text role="headline" numeric>
          USD {order.amount.toFixed(2)}
        </Text>
      </Inline>
    </Stack>
  );
}
export function History({ order }: { order: Order }) {
  const log: [string, string, IconName][] = [
    ['Ready for pickup', '14:12', 'truck'],
    ['Packed by June Park', '13:46', 'package'],
    ['Labels printed', '12:40', 'tag'],
    ['Picked at ' + order.site, '11:35', 'warehouse'],
    ['Payment received', '09:14', 'success'],
    ['Order placed online', '09:13', 'clock'],
  ];
  if (order.status === 'In transit' || order.status === 'Delivered')
    log.unshift(['Collected by courier', '15:22', 'truck']);
  if (order.status === 'Delivered') log.unshift(['Delivered to reception', '17:45', 'check']);
  if (order.status === 'Packing') log.splice(0, 2);
  return (
    <Timeline
      events={log.map(([title, time, icon]) => ({
        id: title,
        title,
        time: order.date + ' · ' + time,
        icon,
        dateTime: '2026-05-0' + order.date[0] + 'T' + time,
      }))}
    />
  );
}
export function Comments({ comments, post }: { comments: string[]; post: (text: string) => void }) {
  const [text, set] = useState('');
  return (
    <Stack gap="md">
      {[
        'Please call reception on arrival.',
        'Added the delivery instructions to the driver’s note.',
        ...comments,
      ].map((body, i) => (
        <Inline key={i} wrap={false} align="start">
          <Avatar size="small" decorative name={i ? 'June Park' : 'Kai Wong'} />
          <Stack gap="xxs">
            <Text role="headline">{i ? 'June Park' : 'Kai Wong'}</Text>
            <Text role="callout">{body}</Text>
          </Stack>
        </Inline>
      ))}
      <TextField label="Internal comment" value={text} onChange={set} placeholder="Add a note for the team" />
      <Inline>
        <Button
          isDisabled={!text.trim()}
          onPress={() => {
            post(text);
            set('');
          }}
        >
          Post comment
        </Button>
      </Inline>
    </Stack>
  );
}

export const preferences = [
  [
    'Customer messages',
    'Choose when to hear from your customers.',
    'New conversations',
    'Replies to my orders',
    'Mentions in internal comments',
  ],
  [
    'Fulfilment',
    'Follow the handoff from warehouse to courier.',
    'Packing complete',
    'Pickup reminders',
    'Delivery exceptions',
  ],
  [
    'Stock and returns',
    'Keep the team ahead of inventory changes.',
    'Low stock',
    'Return requests',
    'Inbound shipments',
  ],
  [
    'Reports',
    'Send summaries to your work email.',
    'Daily dispatch summary',
    'Weekly performance report',
    'Monthly billing statement',
  ],
] as const;
export const initialPrefs = [
  'New conversations',
  'Mentions in internal comments',
  'Pickup reminders',
  'Delivery exceptions',
  'Low stock',
  'Return requests',
  'Weekly performance report',
];
export function Settings({
  value,
  set,
  failed,
}: {
  value: string[];
  set: (next: string[]) => void;
  failed: ReactNode;
}) {
  return (
    <Stack gap="xl">
      {preferences.map(([name, desc, ...options], i) => (
        <Grid key={name} className="Harbour-settings" align="start">
          <Stack gap="xs">
            <Heading role="title3">{name}</Heading>
            <Text role="callout" tone="secondary">
              {desc}
            </Text>
          </Stack>
          <Surface padding="md">
            {i === 3 && failed ? (
              failed
            ) : (
              <Stack gap="md">
                {options.map((option) => (
                  <Switch
                    labelPosition="start"
                    key={option}
                    isSelected={value.includes(option)}
                    onChange={(on) => set(on ? [...value, option] : value.filter((v) => v !== option))}
                  >
                    {option}
                  </Switch>
                ))}
              </Stack>
            )}
          </Surface>
        </Grid>
      ))}
    </Stack>
  );
}

export function Loading({ page }: { page: Page }) {
  const lines = (n: number) => (
    <Stack gap="md">
      {Array.from({ length: n }, (_, i) => (
        <Skeleton key={i} style={{ inlineSize: i % 3 === 2 ? '72%' : '100%' }} />
      ))}
    </Stack>
  );
  const panel = (n: number) => (
    <Surface>
      <Stack gap="lg">
        <Skeleton style={{ inlineSize: '40%' }} />
        <Divider />
        {lines(n)}
      </Stack>
    </Surface>
  );
  return (
    <Stack role="status" gap="lg">
      <Text role="footnote" tone="secondary">
        Loading {names[page]}…
      </Text>
      {page === 'Overview' && (
        <Grid className="Harbour-kpis" minColumnWidth="12rem">
          {trends.map((_, i) => (
            <Surface key={i}>{lines(4)}</Surface>
          ))}
        </Grid>
      )}
      {page === 'Settings' ? (
        preferences.map(([label]) => (
          <Grid key={label} className="Harbour-settings">
            {lines(2)}
            {panel(3)}
          </Grid>
        ))
      ) : page === 'Collection' ? (
        <>
          <Grid columns={4}>
            {trends.map((_, i) => (
              <Skeleton key={i} variant="block" />
            ))}
          </Grid>
          {panel(18)}
        </>
      ) : (
        <Grid className={'Harbour-columns ' + (page === 'Inbox' ? 'Harbour-reverse' : '')} align="start">
          <Stack>
            {panel(page === 'Wizard' ? 5 : 10)}
            {page !== 'Wizard' && panel(6)}
          </Stack>
          <Stack>
            {panel(5)}
            {page !== 'Wizard' && panel(9)}
          </Stack>
        </Grid>
      )}
    </Stack>
  );
}
