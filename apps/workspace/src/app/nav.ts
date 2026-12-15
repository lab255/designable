import type { IconName } from '@able.online/design/react';

export interface Destination {
  path: string;
  label: string;
  icon: IconName;
  /** Other words people use for it: searched by the command palette. */
  also?: string;
}

export const NAV: ReadonlyArray<{ group: string; items: readonly Destination[] }> = [
  { group: 'Work', items: [
    { path: '/', label: 'Overview', icon: 'grid', also: 'home dashboard' },
    { path: '/inbox', label: 'Inbox', icon: 'inbox', also: 'messages triage support' },
    { path: '/orders', label: 'Orders', icon: 'package', also: 'sales' },
    { path: '/shipments', label: 'Shipments', icon: 'truck', also: 'deliveries carriers tracking' },
    { path: '/returns', label: 'Returns', icon: 'return', also: 'refunds' },
  ] },
  { group: 'Catalogue', items: [
    { path: '/products', label: 'Products', icon: 'tag', also: 'items skus' },
    { path: '/stock', label: 'Stock', icon: 'warehouse', also: 'inventory bins warehouse' },
    { path: '/suppliers', label: 'Suppliers', icon: 'building', also: 'vendors' },
    { path: '/imports', label: 'Imports', icon: 'upload', also: 'csv upload data' },
  ] },
  { group: 'Customers', items: [
    { path: '/customers', label: 'Customers', icon: 'users', also: 'accounts companies' },
    { path: '/price-lists', label: 'Price lists', icon: 'layers', also: 'pricing discounts' },
    { path: '/reports', label: 'Reports', icon: 'chart', also: 'analytics' },
  ] },
  { group: 'Workspace', items: [
    { path: '/rules', label: 'Rules', icon: 'bolt', also: 'automation workflows' },
    { path: '/people', label: 'People', icon: 'user', also: 'team users roles' },
    { path: '/audit-log', label: 'Audit log', icon: 'clock', also: 'history activity' },
    { path: '/settings', label: 'Settings', icon: 'settings', also: 'preferences appearance' },
  ] },
];

export const DESTINATIONS = NAV.flatMap((g) => g.items);
export const sectionOf = (path: string) =>
  DESTINATIONS.find((d) => (d.path === '/' ? path === '/' : path === d.path || path.startsWith(`${d.path}/`)));
