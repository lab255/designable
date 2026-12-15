import { rng, type Rng } from './random';
import type {
  Address, AuditEvent, Conversation, Customer, ImportRun, Order, OrderIssue, OrderLine, OrderStatus, Person, PriceList,
  Product, Return, Rule, Shipment, Supplier, Tables, TableName, Warehouse,
} from './types';

/** The workspace's clock is fixed, so ages and charts read the same on every visit. */
export const NOW = Date.UTC(2026, 10, 12, 10, 24);
export const DAY = 86_400_000;
export const HOUR = 3_600_000;
const MIN = 60_000;

/** The signed-in person. */
export const ME = 'u-01';

const FIRST = ['Maren', 'Tomasz', 'Priya', 'Joost', 'Ewa', 'Callum', 'Ines', 'Bram', 'Niamh', 'Oskar', 'Leila', 'Huw', 'Sanne', 'Piotr', 'Amara', 'Declan', 'Katrijn', 'Rhys', 'Zofia', 'Mateus', 'Freya', 'Yusuf', 'Hanneke', 'Gareth', 'Linnea', 'Marek'];
const LAST = ['Okafor', 'Visser', 'Nowak', 'Pritchard', 'Raman', 'de Boer', 'Kowalska', 'Fraser', 'Lindqvist', 'Moreau', 'Byrne', 'Jansen', 'Wiśniewski', 'Hughes', 'Adeyemi', 'Bakker', 'Salgado', 'Zieliński', 'Marsh', 'Haddad', 'Dekker', 'Penrose'];

const PLACES: ReadonlyArray<{ city: string; country: string; code: (r: Rng) => string }> = [
  { city: 'Bristol', country: 'United Kingdom', code: (r) => `BS${r.int(1, 16)} ${r.int(1, 9)}${letters(r)}` },
  { city: 'Plymouth', country: 'United Kingdom', code: (r) => `PL${r.int(1, 9)} ${r.int(1, 9)}${letters(r)}` },
  { city: 'Hull', country: 'United Kingdom', code: (r) => `HU${r.int(1, 13)} ${r.int(1, 9)}${letters(r)}` },
  { city: 'Cardiff', country: 'United Kingdom', code: (r) => `CF${r.int(10, 24)} ${r.int(1, 9)}${letters(r)}` },
  { city: 'Aberdeen', country: 'United Kingdom', code: (r) => `AB${r.int(10, 25)} ${r.int(1, 9)}${letters(r)}` },
  { city: 'Cork', country: 'Ireland', code: (r) => `T12 ${letters(r)}${r.int(10, 99)}` },
  { city: 'Rotterdam', country: 'Netherlands', code: (r) => `30${r.int(11, 89)} ${letters(r)}` },
  { city: 'Den Helder', country: 'Netherlands', code: (r) => `17${r.int(80, 89)} ${letters(r)}` },
  { city: 'Antwerp', country: 'Belgium', code: (r) => `20${r.int(10, 60)}` },
  { city: 'Gdańsk', country: 'Poland', code: (r) => `80-${r.int(100, 890)}` },
  { city: 'Szczecin', country: 'Poland', code: (r) => `70-${r.int(100, 890)}` },
  { city: 'Esbjerg', country: 'Denmark', code: (r) => `67${r.int(10, 60)}` },
];
const STREETS = ['Quay Road', 'Harbour Street', 'Dock Lane', 'Havenstraat', 'Kadeweg', 'Portowa', 'Mill Lane', 'Foundry Way', 'Station Road', 'Industrieweg', 'Wharf Street', 'Canal Side'];

const CO_A = ['Aldwick', 'Harbourside', 'Northgate', 'Van Houten', 'Brightwater', 'Kestrel', 'Pommer', 'Severn', 'Baltic', 'Tamar', 'Maas', 'Cobalt', 'Westerly', 'Trident', 'Fairlead', 'Ironwood', 'Skerry', 'Lowland', 'Anchor Bay', 'Penhallow', 'Rijnmond', 'Eastmoor', 'Solent', 'Wisła', 'Drumlin', 'Haven', 'Coldstream', 'Merrow'];
const CO_B: ReadonlyArray<readonly [string, string]> = [
  ['Boatyard', 'Boatbuilding'], ['Marine Services', 'Ship repair'], ['Plumbing & Heating', 'Building services'], ['Fisheries', 'Fishing'],
  ['Offshore', 'Offshore energy'], ['Chandlery', 'Retail'], ['Water Systems', 'Utilities'], ['Shipwrights', 'Boatbuilding'],
  ['Aquaculture', 'Fishing'], ['Mechanical', 'Building services'], ['Harbour Works', 'Ports'], ['Yachts', 'Boatbuilding'], ['Engineering', 'Ship repair'],
];

const CATALOGUE: ReadonlyArray<{ category: string; code: string; names: string[]; sizes: string[]; price: [number, number] }> = [
  { category: 'Valves', code: 'VLV', names: ['Bronze gate valve', 'Ball valve, full bore', 'Non-return valve', 'Seacock, flanged', 'Solenoid valve 24 V', 'Butterfly valve'], sizes: ['DN15', 'DN20', 'DN25', 'DN32', 'DN40', 'DN50', 'DN80'], price: [14, 260] },
  { category: 'Pumps', code: 'PMP', names: ['Bilge pump, submersible', 'Diaphragm pump', 'Circulation pump', 'Fresh water pump', 'Impeller kit'], sizes: ['12 V', '24 V', '230 V', '40 l/min', '75 l/min'], price: [38, 890] },
  { category: 'Fittings', code: 'FIT', names: ['Compression elbow', 'Equal tee, brass', 'Hose tail', 'Reducing coupling', 'Through-hull fitting', 'Union, stainless'], sizes: ['15 mm', '22 mm', '28 mm', '½ in', '¾ in', '1 in', '1½ in'], price: [2, 64] },
  { category: 'Fasteners', code: 'FST', names: ['Hex bolt A4', 'Coach screw A4', 'Nyloc nut A4', 'Penny washer A4', 'Threaded rod A4'], sizes: ['M6 × 40', 'M8 × 50', 'M10 × 60', 'M12 × 80', 'M16 × 100'], price: [4, 48] },
  { category: 'Hose & pipe', code: 'HSE', names: ['Sanitation hose', 'Fuel hose, ISO 7840', 'Reinforced water hose', 'Exhaust hose, wet', 'Copper pipe'], sizes: ['13 mm', '19 mm', '25 mm', '38 mm', '51 mm'], price: [6, 120] },
  { category: 'Rigging', code: 'RIG', names: ['Wire rope 7×19', 'Bow shackle', 'Turnbuckle, closed', 'Swageless terminal', 'Snatch block'], sizes: ['4 mm', '6 mm', '8 mm', '10 mm', '12 mm'], price: [7, 210] },
  { category: 'Sealants', code: 'SEA', names: ['Polyurethane sealant', 'Butyl tape', 'Thread sealant', 'Epoxy filler'], sizes: ['290 ml', '310 ml', '10 m roll', '1 kg'], price: [5, 42] },
  { category: 'Electrical', code: 'ELE', names: ['Tinned cable, 2 core', 'Busbar, 10 way', 'Waterproof connector', 'Battery isolator', 'Float switch'], sizes: ['1.5 mm²', '2.5 mm²', '4 mm²', '10 A', '30 A', '150 A'], price: [3, 165] },
];

const SUP_A = ['Nordvent', 'Halden', 'Calder', 'Ferrex', 'Osprey', 'Marlin', 'Teknika', 'Brabant', 'Linden', 'Corvo', 'Stavanger', 'Pomorze', 'Isar', 'Ridgeway', 'Tarn', 'Vulcan'];
const SUP_B = ['Valves', 'Castings', 'Pumps', 'Industrial', 'Hydraulics', 'Metals', 'Components', 'Polymers'];

export const WAREHOUSES: readonly Warehouse[] = ['Bristol', 'Rotterdam', 'Gdańsk'];
const CARRIERS = ['Norfreight', 'Parcelway', 'Blue Lorry', 'Dockline Express', 'Vandaag Koerier'];

function letters(r: Rng): string {
  const a = 'ABDEFGHJLNPQRSTUWXYZ';
  return r.pick([...a]) + r.pick([...a]);
}
const round = (n: number) => Math.round(n * 100) / 100;
const slug = (s: string) => s.normalize('NFD').replace(/[^a-zA-Z]+/g, '').toLowerCase();

function people(): Person[] {
  const r = rng(11);
  const roles: ReadonlyArray<readonly [Person['role'], string]> = [
    ['Operations', 'Order desk'], ['Operations', 'Order desk'], ['Sales', 'Accounts'], ['Warehouse', 'Bristol'], ['Warehouse', 'Rotterdam'], ['Warehouse', 'Gdańsk'], ['Finance', 'Credit control'], ['Viewer', 'Audit'],
  ];
  const out: Person[] = [
    { id: ME, name: 'Maren Visser', email: 'maren.visser@marlowpike.example', role: 'Admin', team: 'Order desk', status: 'active', lastSeen: NOW - 2 * MIN },
  ];
  const seen = new Set(['Maren Visser']);
  while (out.length < 46) {
    const name = `${r.pick(FIRST)} ${r.pick(LAST)}`;
    if (seen.has(name)) continue;
    seen.add(name);
    const [role, team] = out.length < 7 ? roles[(out.length - 1) % 3]! : r.pick(roles);
    const status = out.length < 12 ? 'active' : r.weighted([['active', 86], ['invited', 9], ['suspended', 5]] as const);
    const [first, ...rest] = name.split(' ');
    out.push({
      id: `u-${String(out.length + 1).padStart(2, '0')}`, name, role, team, status,
      email: `${slug(first!)}.${slug(rest.join(''))}@marlowpike.example`,
      lastSeen: status === 'invited' ? 0 : NOW - r.int(1, 60 * 24 * (status === 'active' ? 4 : 60)) * MIN,
    });
  }
  return out;
}

function customers(): Customer[] {
  const r = rng(21);
  const out: Customer[] = [];
  const seen = new Set<string>();
  while (out.length < 340) {
    const [suffix, sector] = r.pick(CO_B);
    const name = `${r.pick(CO_A)} ${suffix}`;
    if (seen.has(name)) continue;
    seen.add(name);
    const place = r.pick(PLACES);
    const limit = r.pick([2_500, 5_000, 10_000, 25_000, 50_000]);
    const status = r.weighted([['active', 88], ['on-hold', 5], ['prospect', 7]] as const);
    out.push({
      id: `C-${1001 + out.length}`, name, sector, city: place.city, country: place.country,
      ownerId: `u-0${r.int(1, 7)}`, status, creditLimit: limit,
      balance: status === 'prospect' ? 0 : round(limit * (status === 'on-hold' ? 1 + r.next() * 0.3 : r.next() * 0.9)),
      orders: 0, since: NOW - r.int(60, 4200) * DAY,
      email: `orders@${slug(name)}.example`, phone: `+44 20 7946 0${r.int(100, 999)}`,
    });
  }
  return out;
}

function suppliers(): Supplier[] {
  const r = rng(31);
  const out: Supplier[] = [];
  for (const a of SUP_A) for (const b of SUP_B.slice(0, 4)) {
    out.push({
      id: `S-${201 + out.length}`, name: `${a} ${r.chance(0.5) ? b : r.pick(SUP_B.slice(4))}`,
      country: r.pick(['Netherlands', 'Germany', 'Poland', 'Italy', 'Sweden', 'United Kingdom', 'Norway']),
      category: r.pick(CATALOGUE).category, leadDays: r.int(3, 45), onTime: r.int(71, 99), openOrders: r.int(0, 12),
      status: r.weighted([['approved', 82], ['review', 12], ['paused', 6]] as const),
      contact: `${r.pick(FIRST)} ${r.pick(LAST)}`, email: '',
    });
  }
  const seen = new Set<string>();
  return out.filter((s) => !seen.has(s.name) && seen.add(s.name)).map((s) => ({ ...s, email: `sales@${slug(s.name)}.example` }));
}

function products(supplierIds: string[]): Product[] {
  const r = rng(41);
  const out: Product[] = [];
  for (const group of CATALOGUE) for (const name of group.names) for (const size of group.sizes) for (let finish = 0; finish < 4; finish += 1) {
    if (finish > 1 && (group.price[1] > 100 || r.chance(0.35))) continue;
    if (finish === 1 && group.price[1] > 250) continue;
    const price = round(group.price[0] + (group.price[1] - group.price[0]) * r.next() ** 2);
    const reorderAt = r.int(4, 60);
    const status = r.weighted([['active', 84], ['low', 9], ['out', 4], ['discontinued', 3]] as const);
    const onHand = status === 'out' ? 0 : status === 'low' ? r.int(1, reorderAt) : status === 'discontinued' ? r.int(0, 12) : reorderAt + r.int(10, 900);
    out.push({
      id: `${group.code}-${1000 + out.length}`, name: `${name}, ${size}${['', ', pack of 5', ', pack of 25', ', trade box'][finish]}`,
      category: group.category, supplierId: r.pick(supplierIds), price: round(price * [1, 4.6, 21, 60][finish]!), cost: round(price * [1, 4.6, 21, 60][finish]! * (0.52 + r.next() * 0.2)),
      onHand, reserved: Math.min(onHand, r.int(0, 40)), reorderAt, status, updated: NOW - r.int(1, 200) * DAY,
    });
  }
  return out;
}

const NOTES = ['', '', '', '', 'Leave with the yard office, not the gatehouse.', 'Call 30 minutes before delivery.', 'Tail-lift vehicle needed: no forklift on site.', 'Book in with stores before 14:00.'];
export const FIXED_FAILED = 'MP-58214';

function orders(cs: Customer[], ps: Product[]): Order[] {
  const r = rng(51);
  const out: Order[] = [];
  const buyers = cs.filter((c) => c.status !== 'prospect');
  const count = 4200;
  let at = NOW - 11 * MIN;
  for (let i = 0; i < count; i += 1) {
    const age = (NOW - at) / DAY;
    const customer = r.pick(buyers);
    const status: OrderStatus = age < 1.2
      ? r.weighted([['confirmed', 62], ['picking', 22], ['failed', 8], ['on-hold', 8]])
      : age < 4
        ? r.weighted([['confirmed', 10], ['picking', 26], ['shipped', 52], ['failed', 4], ['on-hold', 6], ['cancelled', 2]])
        : age < 9
          ? r.weighted([['shipped', 42], ['delivered', 52], ['on-hold', 2], ['failed', 1], ['cancelled', 3]])
          : r.weighted([['delivered', 96], ['cancelled', 4]]);
    const issue: OrderIssue | null = status === 'failed'
      ? r.weighted([['address', 40], ['payment', 34], ['customs', 26]])
      : status === 'on-hold' ? r.weighted([['stock', 62], ['credit', 38]]) : null;
    const lines: OrderLine[] = Array.from({ length: r.weighted([[1, 20], [2, 26], [3, 22], [4, 14], [6, 12], [9, 6]]) }, () => {
      const p = r.pick(ps);
      return { sku: p.id, qty: r.weighted([[1, 48], [2, 26], [4, 16], [10, 10]]), price: p.price };
    });
    const place = PLACES.find((p) => p.city === customer.city)!;
    const address: Address = {
      name: customer.name, line1: `${r.int(1, 180)} ${r.pick(STREETS)}`, city: place.city, postcode: place.code(r), country: place.country,
    };
    if (issue === 'address') address.postcode = address.postcode.slice(0, -2);
    customer.orders += 1;
    out.push({
      id: `MP-${58231 - i}`, customerId: customer.id, ownerId: customer.ownerId, status, issue,
      channel: r.weighted([['Web', 46], ['EDI', 30], ['Email', 15], ['Phone', 9]]),
      warehouse: customer.country === 'United Kingdom' || customer.country === 'Ireland' ? 'Bristol' : customer.country === 'Poland' ? 'Gdańsk' : 'Rotterdam',
      placed: at, promised: at + r.int(2, 6) * DAY, reference: `PO-${r.int(10_000, 99_999)}`,
      service: r.weighted([['Standard', 70], ['Express', 22], ['Collection', 8]]), address, lines,
      total: round(lines.reduce((sum, l) => sum + l.qty * l.price, 0)), note: r.pick(NOTES),
    });
    // Orders arrive in working hours, with a weekly rhythm.
    at -= Math.round(-Math.log(1 - r.next()) * 27 * MIN);
    while (new Date(at).getUTCHours() < 6 || new Date(at).getUTCHours() > 18) at -= 11 * HOUR;
    if ([0, 6].includes(new Date(at).getUTCDay()) && r.chance(0.7)) at -= DAY;
  }
  // One order the sample journeys rely on: a postcode with its last two letters missing.
  const i = out.findIndex((o) => o.id === FIXED_FAILED);
  const base = out[i]!;
  const severn = cs.find((c) => c.city === 'Bristol' && c.status === 'active')!;
  out[i] = {
    ...base, customerId: severn.id, ownerId: ME, status: 'failed', issue: 'address', service: 'Express', warehouse: 'Bristol', channel: 'Web',
    address: { name: severn.name, line1: '14 Wharf Street', city: 'Bristol', postcode: 'BS1 4', country: 'United Kingdom' },
    note: 'Leave with the yard office, not the gatehouse.',
  };
  return out;
}

function shipments(os: Order[]): Shipment[] {
  const r = rng(61);
  const sent = os.filter((o) => o.status === 'shipped' || o.status === 'delivered').slice(0, 2400);
  return sent.map((o, i) => {
    const dispatched = o.placed + r.int(4, 40) * HOUR;
    return {
      id: `SH-${90412 - i}`, orderId: o.id, customerId: o.customerId, carrier: r.pick(CARRIERS),
      status: o.status === 'delivered' ? 'delivered' : r.weighted([['label-created', 14], ['in-transit', 52], ['out-for-delivery', 18], ['delayed', 10], ['exception', 6]]),
      from: o.warehouse, to: `${o.address.city}, ${o.address.country}`, parcels: r.int(1, 8), weight: round(r.next() * 80 + 0.4),
      dispatched: Math.min(dispatched, NOW - HOUR), eta: o.promised,
    };
  });
}

function returns(os: Order[]): Return[] {
  const r = rng(71);
  return os.filter((o) => o.status === 'delivered').filter(() => r.chance(0.065)).slice(0, 220).map((o, i) => {
    const line = r.pick(o.lines);
    const qty = r.int(1, line.qty);
    const old = i > 40;
    return {
      id: `RT-${4408 - i}`, orderId: o.id, customerId: o.customerId, sku: line.sku, qty,
      reason: r.pick(['Damaged in transit', 'Wrong item', 'Ordered too many', 'Faulty', 'Arrived late'] as const),
      status: old ? r.weighted([['refunded', 86], ['declined', 14]] as const) : r.pick(['requested', 'requested', 'in-transit', 'inspecting', 'refunded'] as const),
      value: round(qty * line.price), opened: Math.min(o.promised + r.int(1, 12) * DAY, NOW - r.int(1, 30) * HOUR),
    };
  }).sort((a, b) => b.opened - a.opened);
}

const THREADS: ReadonlyArray<{ kind: Conversation['kind']; subject: string; body: string; reply?: string }> = [
  { kind: 'Delivery', subject: 'Where is our order?', body: 'Morning. {order} was due yesterday and the carrier page still says "label created". We have a boat on the slip waiting for these. Can you tell me where it is?', reply: 'Sorry about that. I have asked the depot to check the cage and will come back to you before noon.' },
  { kind: 'Delivery', subject: 'Change of delivery address', body: 'Please send {order} to our second yard instead of the office. Same town, the entrance is on Dock Lane. Can it still be changed?' },
  { kind: 'Delivery', subject: 'Need it a day earlier', body: 'Is there any way to bring {order} forward by a day? Happy to pay for express.' },
  { kind: 'Stock', subject: 'Part shipment on {order}?', body: 'If the pumps are short, please send the rest now and let the pumps follow. We can start on the pipework.', reply: 'We can do that. The pumps are due in on Monday; I will split the order today.' },
  { kind: 'Stock', subject: 'Equivalent for a discontinued valve', body: 'We used to buy the DN25 flanged seacock from you and it has gone from the catalogue. What do you suggest instead? It needs to be bronze.' },
  { kind: 'Payment', subject: 'Card declined, please retry', body: 'Our bank blocked the payment on {order} by mistake. They have lifted it, so please try again.' },
  { kind: 'Payment', subject: 'Invoice does not match our PO', body: 'The invoice for {order} has carriage on it. Our agreement is free carriage over €500. Please correct it and resend.', reply: 'You are right, that is our mistake. A corrected invoice is on its way.' },
  { kind: 'Returns', subject: 'Two elbows arrived cracked', body: 'Opened {order} this morning and two of the elbows are cracked across the flange. Photos to follow. Can you replace them?' },
  { kind: 'Returns', subject: 'Ordered the wrong size', body: 'We ordered 22 mm and need 28 mm on {order}. The box is unopened. How do we send it back?' },
  { kind: 'Account', subject: 'Raise our credit limit', body: 'We have a refit starting in December and will go over our limit. Who do I speak to about raising it for the winter?' },
  { kind: 'Account', subject: 'Add a colleague to our account', body: 'Could you give our new stores manager access to place orders? Same approval limit as me.' },
];

function inbox(cs: Customer[], os: Order[]): Conversation[] {
  const r = rng(81);
  let at = NOW - 6 * MIN;
  return Array.from({ length: 240 }, (_, i) => {
    const t = r.pick(THREADS);
    const order = r.pick(os.slice(0, 260 + i));
    const customer = cs.find((c) => c.id === order.customerId)!;
    const contact = `${r.pick(FIRST)} ${r.pick(LAST)}`;
    const status = i < 46 ? 'open' : r.weighted([['done', 80], ['snoozed', 8], ['open', 12]] as const);
    const assigneeId = i < 46 ? (r.chance(0.4) ? null : `u-0${r.int(1, 5)}`) : `u-0${r.int(1, 7)}`;
    const fill = (s: string) => s.replace('{order}', order.id);
    const messages = [{ from: contact, mine: false, at: t.reply ? at - 3 * HOUR : at, body: fill(t.body) }];
    if (t.reply) messages.push({ from: 'Marlow & Pike', mine: true, at, body: fill(t.reply) });
    const out: Conversation = {
      id: `T-${7300 - i}`, subject: fill(t.subject), kind: t.kind, customerId: customer.id, contact,
      orderId: t.body.includes('{order}') ? order.id : null, assigneeId, priority: r.chance(0.16) ? 'urgent' : 'normal', status,
      unread: i < 9 && r.chance(0.7), updated: at, messages,
    };
    at -= r.int(8, 90) * MIN;
    return out;
  });
}

function audit(ps: Person[], os: Order[]): AuditEvent[] {
  const r = rng(91);
  const kinds: ReadonlyArray<readonly [string, AuditEvent['area'], () => string]> = [
    ['Edited delivery address', 'Orders', () => r.pick(os).id], ['Released from hold', 'Orders', () => r.pick(os).id], ['Cancelled order', 'Orders', () => r.pick(os).id],
    ['Changed price', 'Catalogue', () => `VLV-${r.int(1000, 1150)}`], ['Updated reorder level', 'Catalogue', () => `PMP-${r.int(1160, 1250)}`],
    ['Invited person', 'People', () => r.pick(ps).name], ['Changed role', 'People', () => r.pick(ps).name],
    ['Edited dispatch cut-off', 'Settings', () => r.pick(WAREHOUSES)], ['Turned rule on', 'Settings', () => 'Hold orders over the credit limit'],
    ['Finished import', 'Imports', () => `IMP-${r.int(310, 322)}`],
  ];
  let at = NOW - 4 * MIN;
  return Array.from({ length: 1200 }, (_, i) => {
    const [action, area, target] = r.pick(kinds);
    const event: AuditEvent = { id: `EV-${31840 - i}`, at, personId: `u-0${r.int(1, 9)}`, action, target: target(), area, source: r.weighted([['Web', 78], ['API', 14], ['Rule', 8]] as const) };
    at -= r.int(2, 70) * MIN;
    return event;
  });
}

const priceLists: PriceList[] = [
  ['Trade, United Kingdom', 'GBP', 0, 148, 1180, -320, null, 'active'], ['Trade, Benelux', 'EUR', 2.5, 96, 1180, -320, null, 'active'], ['Trade, Poland', 'PLN', -1.5, 41, 1042, -200, null, 'active'],
  ['Boatbuilders, volume', 'EUR', -12, 22, 640, -90, null, 'active'], ['Offshore framework 2026', 'EUR', -8, 6, 310, -310, 49, 'active'], ['Winter refit', 'GBP', -6, 64, 220, 19, 110, 'scheduled'],
  ['Offshore framework 2027', 'EUR', -8.5, 6, 318, 50, 414, 'draft'], ['Summer clearance', 'EUR', -25, 340, 96, -150, -70, 'expired'], ['Autumn rigging offer', 'GBP', -10, 118, 48, -80, -12, 'expired'],
].map(([name, currency, adjustment, customers, products, from, to, status], i) => ({
  id: `PL-${String(i + 1).padStart(2, '0')}`, name, currency, adjustment, customers, products,
  validFrom: NOW + (from as number) * DAY, validTo: to === null ? null : NOW + (to as number) * DAY, status,
}) as PriceList);

const imports: ImportRun[] = ([
  ['nordvent-autumn-prices.csv', 'Products', 'u-02', 1, 412, 412, 'done'], ['new-accounts-october.csv', 'Customers', 'u-04', 6, 58, 55, 'partial'], ['edi-backfill.csv', 'Orders', 'u-03', 9, 1204, 0, 'failed'],
  ['halden-castings.csv', 'Products', 'u-02', 13, 96, 96, 'done'], ['calder-price-change.csv', 'Products', 'u-01', 21, 260, 251, 'partial'], ['gdansk-opening-stock.csv', 'Products', 'u-06', 34, 1011, 1011, 'done'],
  ['trade-show-leads.csv', 'Customers', 'u-04', 48, 37, 37, 'done'], ['tarn-metals.csv', 'Products', 'u-02', 60, 140, 140, 'done'],
] as const).map(([file, kind, personId, days, rows, imported, status], i) => ({
  id: `IMP-${322 - i}`, file, kind, personId, at: NOW - days * DAY - 3 * HOUR, rows, imported, skipped: rows - imported, status,
}));

const rule = (id: string, name: string, description: string, trigger: string, enabled: boolean, runs: number, days: number, steps: Array<[RuleKind, string, string, string?]>): Rule => ({
  id, name, description, trigger, match: 'all', enabled, runs, updated: NOW - days * DAY,
  steps: steps.map(([kind, field, value, operator], i) => ({ id: `${id}-${i + 1}`, kind, field, value, operator })),
});
type RuleKind = 'condition' | 'action';
const rules: Rule[] = [
  rule('R-01', 'Hold orders over the credit limit', 'Stops an order before picking when the customer owes too much.', 'Order is placed', true, 1284, 12, [['condition', 'Customer balance', 'Credit limit', 'is more than'], ['condition', 'Order total', '€250', 'is more than'], ['action', 'Put the order on hold', 'Credit limit'], ['action', 'Assign to', 'Credit control']]),
  rule('R-02', 'Send express orders to the front of the queue', 'Picks express orders before anything else in the same wave.', 'Order is confirmed', true, 922, 40, [['condition', 'Service', 'Express', 'is'], ['action', 'Set pick priority', 'First']]),
  rule('R-03', 'Split orders when one line is short', 'Ships what is on the shelf and lets the rest follow.', 'Stock is reserved', true, 311, 3, [['condition', 'Lines short', '1', 'is at least'], ['condition', 'Customer allows part shipments', 'Yes', 'is'], ['action', 'Split the order', 'In stock first'], ['action', 'Email the customer', 'Part shipment notice']]),
  rule('R-04', 'Ask for customs papers early', 'Requests commodity codes the day an export order lands.', 'Order is placed', true, 148, 71, [['condition', 'Destination', 'Outside the EU', 'is'], ['action', 'Create a task', 'Collect customs papers'], ['action', 'Assign to', 'Order desk']]),
  rule('R-05', 'Chase suppliers who run late', 'Writes to the supplier the morning after a missed date.', 'Purchase order is late', false, 64, 120, [['condition', 'Days late', '1', 'is at least'], ['action', 'Email the supplier', 'Late delivery']]),
  rule('R-06', 'Flag returns over €500', 'Sends large refunds to a person before any money moves.', 'Return is inspected', true, 29, 18, [['condition', 'Return value', '€500', 'is more than'], ['action', 'Ask for approval', 'Finance']]),
];

export type Seed = { [K in TableName]: Tables[K][] };
let cache: Seed | undefined;

/** Builds every record once, on first use. */
export function seed(): Seed {
  if (cache) return cache;
  const cs = customers();
  const ss = suppliers();
  const ps = products(ss.filter((s) => s.status !== 'paused').map((s) => s.id));
  const us = people();
  const os = orders(cs, ps);
  cache = {
    customers: cs, suppliers: ss, products: ps, people: us, orders: os, shipments: shipments(os), returns: returns(os),
    inbox: inbox(cs, os), audit: audit(us, os), priceLists, imports, rules,
  };
  return cache;
}
