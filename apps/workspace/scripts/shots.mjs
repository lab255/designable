#!/usr/bin/env node
// Screenshots the built app: every page × language × scheme × width.
//   node scripts/shots.mjs --out <dir> [--only orders,inbox] [--lang technical] [--scheme dark] [--width 390] [--viewport] [--height 900]
// Serve it first with `vite preview --port 3300`. Also reports page errors and sideways overflow.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? fallback : process.argv[i + 1]; };
const base = arg('base', 'http://localhost:3300');
const out = arg('out', '../../.cache/workspace-shots');
const list = (name, fallback) => arg(name, fallback).split(',');

export const PAGES = {
  overview: '/', inbox: '/inbox', 'inbox-selected': '/inbox?sel=T-7299,T-7298', orders: '/orders', 'orders-attention': '/orders?status=attention', 'orders-selected': '/orders?status=attention&sel=MP-58214',
  'order-failed': '/orders/MP-58214', 'order-activity': '/orders/MP-58214?tab=activity', 'order-edit': '/orders/MP-58214/edit', 'order-new': '/orders/new',
  shipments: '/shipments', shipment: '/shipments/SH-90400', returns: '/returns', products: '/products', stock: '/stock', suppliers: '/suppliers', imports: '/imports', import: '/imports/new', welcome: '/welcome',
  customers: '/customers', customer: '/customers/C-1006', 'price-lists': '/price-lists', reports: '/reports', rules: '/rules', rule: '/rules/R-03', 'rule-step': '/rules/R-03?step=R-03-1', people: '/people', person: '/people?open=u-02',
  audit: '/audit-log', settings: '/settings', appearance: '/settings/appearance', notifications: '/settings/notifications', danger: '/settings/danger', 'sign-in': '/sign-in', missing: '/nowhere',
  loading: '/orders?demo=loading', empty: '/orders?demo=empty', 'no-results': '/orders?demo=no-results', partial: '/orders?demo=partial', error: '/orders?demo=error', offline: '/orders?demo=offline', denied: '/orders?demo=denied',
  'overview-partial': '/?demo=partial', palette: '/?find=1',
};

const only = arg('only', '');
const names = only ? only.split(',') : Object.keys(PAGES);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch(process.env.ABLE_CHROMIUM ? { executablePath: process.env.ABLE_CHROMIUM } : {});
for (const width of list('width', '1440,390').map(Number)) for (const language of list('lang', 'technical,friendly')) for (const scheme of list('scheme', 'light,dark')) {
  const context = await browser.newContext({ viewport: { width, height: Number(arg('height', width < 700 ? 844 : 900)) }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  await context.addInitScript((prefs) => localStorage.setItem('quayside.prefs', JSON.stringify(prefs)), { language, scheme, density: 'auto' });
  const page = await context.newPage();
  let name = '';
  page.on('pageerror', (e) => console.log(`  ${name}: ${e}`));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(`  ${name}: ${m.text().slice(0, 300)}`); });
  for (name of names) {
    await page.goto(base + (PAGES[name] ?? name));
    if (name !== 'loading') await page.waitForFunction(() => document.querySelector('h1') && !document.querySelector('.ws-TableSkeleton, .ws-PanelSkeleton'));
    await page.waitForTimeout(250);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (over > 0) console.log(`  ${name} ${language} ${width}: ${over}px sideways`);
    await page.screenshot({ path: join(out, `${name.replace(/[^a-z0-9-]+/gi, '_')}-${language}-${scheme}-${width}.png`), fullPage: !process.argv.includes('--viewport') });
  }
  await context.close();
}
await browser.close();
console.log('done', out);
