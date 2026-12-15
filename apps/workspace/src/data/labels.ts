import type { Conversation, Customer, ImportRun, Order, OrderIssue, OrderStatus, Person, PriceList, Product, Return, Shipment, Supplier } from './types';

export type BadgeTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';
type Labels<K extends string> = Record<K, { label: string; tone: BadgeTone }>;

export const orderStatus: Labels<OrderStatus> = {
  failed: { label: 'Failed', tone: 'danger' }, 'on-hold': { label: 'On hold', tone: 'warning' }, confirmed: { label: 'Confirmed', tone: 'neutral' },
  picking: { label: 'Picking', tone: 'info' }, shipped: { label: 'Shipped', tone: 'info' }, delivered: { label: 'Delivered', tone: 'success' }, cancelled: { label: 'Cancelled', tone: 'neutral' },
};
export const customerStatus: Labels<Customer['status']> = {
  active: { label: 'Active', tone: 'success' }, 'on-hold': { label: 'Credit hold', tone: 'warning' }, prospect: { label: 'Prospect', tone: 'neutral' },
};
export const productStatus: Labels<Product['status']> = {
  active: { label: 'In stock', tone: 'success' }, low: { label: 'Low', tone: 'warning' }, out: { label: 'Out of stock', tone: 'danger' }, discontinued: { label: 'Discontinued', tone: 'neutral' },
};
export const supplierStatus: Labels<Supplier['status']> = {
  approved: { label: 'Approved', tone: 'success' }, review: { label: 'In review', tone: 'warning' }, paused: { label: 'Paused', tone: 'neutral' },
};
export const shipmentStatus: Labels<Shipment['status']> = {
  'label-created': { label: 'Label created', tone: 'neutral' }, 'in-transit': { label: 'In transit', tone: 'info' }, 'out-for-delivery': { label: 'Out for delivery', tone: 'info' },
  delivered: { label: 'Delivered', tone: 'success' }, delayed: { label: 'Delayed', tone: 'warning' }, exception: { label: 'Exception', tone: 'danger' },
};
export const returnStatus: Labels<Return['status']> = {
  requested: { label: 'Requested', tone: 'warning' }, 'in-transit': { label: 'In transit', tone: 'info' }, inspecting: { label: 'Inspecting', tone: 'info' },
  refunded: { label: 'Refunded', tone: 'success' }, declined: { label: 'Declined', tone: 'neutral' },
};
export const personStatus: Labels<Person['status']> = {
  active: { label: 'Active', tone: 'success' }, invited: { label: 'Invited', tone: 'info' }, suspended: { label: 'Suspended', tone: 'warning' },
};
export const priceListStatus: Labels<PriceList['status']> = {
  active: { label: 'Active', tone: 'success' }, scheduled: { label: 'Scheduled', tone: 'info' }, draft: { label: 'Draft', tone: 'neutral' }, expired: { label: 'Expired', tone: 'neutral' },
};
export const importStatus: Labels<ImportRun['status']> = {
  done: { label: 'Finished', tone: 'success' }, partial: { label: 'Some rows skipped', tone: 'warning' }, failed: { label: 'Failed', tone: 'danger' },
};
export const inboxStatus: Labels<Conversation['status']> = {
  open: { label: 'Open', tone: 'info' }, snoozed: { label: 'Snoozed', tone: 'neutral' }, done: { label: 'Done', tone: 'success' },
};

/** What is wrong, in words a colleague would use, and the way out. */
export const issues: Record<OrderIssue, { title: string; detail: string; verb: string }> = {
  address: { title: 'The carrier cannot verify the address', detail: 'The postcode is incomplete, so no label was printed. Correct the address and the order goes back to picking.', verb: 'Correct address' },
  payment: { title: 'The card payment was declined', detail: 'Nothing has been charged. Retry the card, or ask the customer for another way to pay.', verb: 'Retry payment' },
  customs: { title: 'Customs papers are missing', detail: 'Two lines have no commodity code. The carrier will not collect without them.', verb: 'Mark papers as added' },
  stock: { title: 'Not enough stock to pick', detail: 'One line is short. Wait for the next delivery, or release the order and ship what is on the shelf.', verb: 'Release and part ship' },
  credit: { title: 'The customer is over their credit limit', detail: 'Finance needs to approve this order, or the customer needs to pay down their balance.', verb: 'Release from hold' },
};
