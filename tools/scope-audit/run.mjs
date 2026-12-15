#!/usr/bin/env node
// Finds components that lean on the page around them.
//
//   node tools/scope-audit/run.mjs --static <storybook dir> [--preflight <css file>]
//        [--mode tokens|preflight|both] [--globals "language:technical"] [--json <file>] [<story id prefix>...]
//
// Each story is measured under its full kit scope, changed in place, and
// measured again:
//   tokens     the scope becomes tokens-only, in an app with a type, colour
//              and link style of its own: nothing from the reset or base is left
//   preflight  Tailwind's reset is loaded in the `base` layer
//   both       the two together
// A property of an element the system owns that moved is a dependency, and is
// reported by class. Exits 1 when there are any.
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
const o = { static: null, mode: 'tokens', globals: '', json: null, preflight: null, ids: [] };
for (let i = 0; i < args.length; i += 1) {
  if (args[i].startsWith('--')) o[args[i].slice(2)] = args[++i];
  else o.ids.push(args[i]);
}
const root = resolve(o.static);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  try {
    const body = await readFile(join(root, path));
    res.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const index = JSON.parse(readFileSync(join(root, 'index.json'), 'utf8'));
const ids = Object.values(index.entries).filter((e) => e.type === 'story').map((e) => e.id).filter((id) => o.ids.length === 0 || o.ids.some((p) => id.startsWith(p)));
const preflight = o.mode === 'tokens' ? '' : readFileSync(resolve(o.preflight), 'utf8');

/** Runs in the page: measure, change, measure, compare. */
function audit({ mode, preflight }) {
  const PROPS = ['display', 'box-sizing', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
    'border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width', 'border-top-color', 'border-top-left-radius', 'background-color',
    'color', 'font-family', 'font-size', 'font-weight', 'font-style', 'line-height', 'letter-spacing', 'font-variant-numeric', 'text-transform', 'text-align', 'text-decoration-line', 'list-style-type',
    'vertical-align', 'max-width', 'appearance', 'opacity', 'outline-style', 'border-collapse', 'border-spacing', 'corner-shape', 'resize'];
  const style = document.createElement('style');
  style.textContent = '*, *::before, *::after { transition: none !important; animation: none !important; }';
  document.head.append(style);
  const stage = [...document.querySelectorAll('[data-able-kit]')].filter((el) => !el.parentElement.closest('[data-able-kit]'));
  const ours = (el) => [...el.classList].some((c) => c.startsWith('able-'));
  const name = (el) => ([...el.classList].find((c) => c.startsWith('able-')) ?? '');
  const measured = [];
  for (const el of new Set(stage.flatMap((s) => [s, ...s.querySelectorAll('*')]))) {
    const owner = el.closest('[class*="able-"]');
    if (!owner || el.namespaceURI !== 'http://www.w3.org/1999/xhtml') continue;
    // An element with no class of ours is judged only where the component itself
    // renders it: as a bare tag, or with the class React Aria gives by default.
    if (!ours(el) && el.className && !el.className.startsWith('react-aria-')) continue;
    measured.push([el, ours(el) ? name(el) : `${name(owner)} > ${el.className.split(' ')[0] || el.localName}`]);
  }
  // A pseudo-element's box model matters only if it changes its size, so there the size itself is compared.
  const sized = PROPS.length;
  PROPS.push('width', 'height');
  const read = () => measured.map(([el]) => ['', '::before', '::after'].map((pseudo) => {
    const s = getComputedStyle(el, pseudo || null);
    if (pseudo && (s.content === 'none' || s.content === 'normal')) return null;
    return PROPS.map((p, k) => (pseudo ? p === 'box-sizing' : k >= sized) ? '' : s.getPropertyValue(p));
  }));
  const before = read();
  if (mode !== 'preflight') {
    const app = document.createElement('style');
    app.textContent = 'html { font-size: 100% } body { font: italic 18px/1.9 Georgia, serif; color: rgb(120, 0, 60); letter-spacing: 0.03em; text-align: start; }';
    document.head.append(app);
    for (const el of document.querySelectorAll('[data-able-kit]')) {
      el.setAttribute('data-able-tokens', el.getAttribute('data-able-kit'));
      el.removeAttribute('data-able-kit');
    }
  }
  if (mode !== 'tokens') {
    const sheet = document.createElement('style');
    sheet.textContent = `@layer base {\n${preflight}\n}`;
    document.head.append(sheet);
  }
  const after = read();
  const moved = {};
  const at = new Map(measured.map(([el], i) => [el, i]));
  const INHERITED = new Set(['color', 'font-family', 'font-size', 'font-weight', 'font-style', 'line-height', 'letter-spacing', 'font-variant-numeric', 'text-transform', 'text-align', 'list-style-type', 'border-collapse', 'border-spacing', 'border-top-color', 'text-decoration-line']);
  // An inherited change is charged to the topmost element that shows it.
  const fromParent = (el, k) => {
    const i = at.get(el.parentElement);
    return INHERITED.has(PROPS[k]) && i != null && before[i][0][k] !== after[i][0][k];
  };
  measured.forEach(([el, label], i) => {
    ['', '::before', '::after'].forEach((pseudo, j) => {
      const [a, b] = [before[i][j], after[i][j]];
      if (!a || !b) return;
      PROPS.forEach((p, k) => { if (a[k] !== b[k] && !(pseudo ? before[i][0][k] !== after[i][0][k] : fromParent(el, k)) && !(p === 'border-top-color' && a[PROPS.indexOf('border-top-width')] === '0px')) (moved[label + pseudo] ??= {})[p] = `${a[k]} → ${b[k]}`; });
    });
  });
  return { moved, count: measured.length };
}

const browser = await chromium.launch(process.env.ABLE_CHROMIUM ? { executablePath: process.env.ABLE_CHROMIUM } : {});
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
const found = {};
const skipped = [];
let elements = 0;
const queue = [...ids];
await Promise.all(Array.from({ length: 6 }, async () => {
  const page = await context.newPage();
  for (let id = queue.shift(); id; id = queue.shift()) {
    try {
      await page.goto(`${base}/iframe.html?id=${id}&viewMode=story${o.globals ? `&globals=${encodeURIComponent(o.globals)}` : ''}`, { waitUntil: 'load' });
      await page.waitForSelector('[data-able-kit]', { timeout: 8000 });
      await page.waitForTimeout(250);
      const { moved, count } = await page.evaluate(audit, { mode: o.mode, preflight });
      elements += count;
      for (const [label, props] of Object.entries(moved)) {
        const entry = (found[label] ??= { props: {}, stories: new Set() });
        Object.assign(entry.props, props);
        entry.stories.add(id);
      }
    } catch (error) {
      skipped.push(`${id}: ${String(error).split('\n')[0]}`);
    }
  }
}));
await browser.close();
server.close();

const rows = Object.entries(found).sort(([a], [b]) => a.localeCompare(b));
for (const [label, { props, stories }] of rows) {
  console.log(`${label}  (${stories.size} stories, e.g. ${[...stories][0]})`);
  for (const [p, change] of Object.entries(props)) console.log(`    ${p}: ${change}`);
}
console.log(`\n${ids.length - skipped.length} stories, ${elements} elements, ${rows.length} with a dependency${skipped.length ? `; not measured: ${skipped.length}\n${skipped.join('\n')}` : ''}`);
if (o.json) await writeFile(o.json, JSON.stringify(Object.fromEntries(rows.map(([k, v]) => [k, { props: v.props, stories: [...v.stories] }])), null, 2));
process.exitCode = rows.length ? 1 : 0;
