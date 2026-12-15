export type OrderStatus = 'failed' | 'on-hold' | 'confirmed' | 'picking' | 'shipped' | 'delivered' | 'cancelled';
export type OrderIssue = 'address' | 'payment' | 'stock' | 'customs' | 'credit';
export type Channel = 'Web' | 'EDI' | 'Phone' | 'Email';
export type Warehouse = 'Bristol' | 'Rotterdam' | 'Gdańsk';

export interface Address {
  name: string;
  line1: string;
  city: string;
  postcode: string;
  country: string;
}

export interface OrderLine {
  sku: string;
  qty: number;
  price: number;
}

export interface Order {
  id: string;
  customerId: string;
  ownerId: string;
  status: OrderStatus;
  issue: OrderIssue | null;
  channel: Channel;
  warehouse: Warehouse;
  placed: number;
  promised: number;
  reference: string;
  service: 'Standard' | 'Express' | 'Collection';
  address: Address;
  lines: OrderLine[];
  total: number;
  note: string;
}

export interface Customer {
  id: string;
  name: string;
  sector: string;
  city: string;
  country: string;
  ownerId: string;
  status: 'active' | 'on-hold' | 'prospect';
  creditLimit: number;
  balance: number;
  orders: number;
  since: number;
  email: string;
  phone: string;
}

export interface Product {
  id: string;
  name: string;
  category: string;
  supplierId: string;
  price: number;
  cost: number;
  onHand: number;
  reserved: number;
  reorderAt: number;
  status: 'active' | 'low' | 'out' | 'discontinued';
  updated: number;
}

export interface Supplier {
  id: string;
  name: string;
  country: string;
  category: string;
  leadDays: number;
  onTime: number;
  openOrders: number;
  status: 'approved' | 'review' | 'paused';
  contact: string;
  email: string;
}

export interface Shipment {
  id: string;
  orderId: string;
  customerId: string;
  carrier: string;
  status: 'label-created' | 'in-transit' | 'out-for-delivery' | 'delivered' | 'delayed' | 'exception';
  from: Warehouse;
  to: string;
  parcels: number;
  weight: number;
  dispatched: number;
  eta: number;
}

export interface Return {
  id: string;
  orderId: string;
  customerId: string;
  sku: string;
  qty: number;
  reason: 'Damaged in transit' | 'Wrong item' | 'Ordered too many' | 'Faulty' | 'Arrived late';
  status: 'requested' | 'in-transit' | 'inspecting' | 'refunded' | 'declined';
  value: number;
  opened: number;
}

export interface Person {
  id: string;
  name: string;
  email: string;
  role: 'Admin' | 'Operations' | 'Sales' | 'Warehouse' | 'Finance' | 'Viewer';
  team: string;
  status: 'active' | 'invited' | 'suspended';
  lastSeen: number;
}

export interface AuditEvent {
  id: string;
  at: number;
  personId: string;
  action: string;
  target: string;
  area: 'Orders' | 'Catalogue' | 'People' | 'Settings' | 'Imports';
  source: 'Web' | 'API' | 'Rule';
}

export interface Message {
  from: string;
  mine: boolean;
  at: number;
  body: string;
}

export interface Conversation {
  id: string;
  subject: string;
  kind: 'Delivery' | 'Stock' | 'Payment' | 'Returns' | 'Account';
  customerId: string;
  contact: string;
  orderId: string | null;
  assigneeId: string | null;
  priority: 'urgent' | 'normal';
  status: 'open' | 'snoozed' | 'done';
  unread: boolean;
  updated: number;
  messages: Message[];
}

export interface PriceList {
  id: string;
  name: string;
  currency: 'EUR' | 'GBP' | 'PLN';
  adjustment: number;
  customers: number;
  products: number;
  validFrom: number;
  validTo: number | null;
  status: 'active' | 'scheduled' | 'expired' | 'draft';
}

export interface ImportRun {
  id: string;
  file: string;
  kind: 'Products' | 'Customers' | 'Orders';
  personId: string;
  at: number;
  rows: number;
  imported: number;
  skipped: number;
  status: 'done' | 'partial' | 'failed';
}

export interface RuleStep {
  id: string;
  kind: 'condition' | 'action';
  field: string;
  operator?: string;
  value: string;
}

export interface Rule {
  id: string;
  name: string;
  description: string;
  trigger: string;
  match: 'all' | 'any';
  enabled: boolean;
  runs: number;
  updated: number;
  steps: RuleStep[];
}

export interface Tables {
  orders: Order;
  customers: Customer;
  products: Product;
  suppliers: Supplier;
  shipments: Shipment;
  returns: Return;
  people: Person;
  audit: AuditEvent;
  inbox: Conversation;
  priceLists: PriceList;
  imports: ImportRun;
  rules: Rule;
}
export type TableName = keyof Tables;
