#!/usr/bin/env node
// Screenshots Storybook stories (or any URL) with headless Chromium.
//
//   node tools/shoot.mjs --static <storybook-static dir> --out <dir> \
//        [--globals "kits:all;scheme:dark"] [--size 1440x900] [--full] [--wait 1500] \
//        [--scale number] [--contrast more] [--forced] [--reduced-motion] <story-id | url>...
//
// --wait gives a story's play function time to finish, so open overlays and
// focus rings are in the picture. Use it with one kit, not kits:all: six
// copies of a story fight over focus and portals.
//
// A story id looks like `components-button--variants`. ABLE_CHROMIUM may point
// at a Chromium binary when Playwright's own download is unavailable.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { mkdirSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
const opt = { static: null, out: 'shots', globals: '', size: '1440x900', full: false, wait: 350, scale: 2, targets: [] };
for (let i = 0; i < args.length; i += 1) {
  const a = args[i];
  if (a === '--static') opt.static = args[++i];
  else if (a === '--out') opt.out = args[++i];
  else if (a === '--globals') opt.globals = args[++i];
  else if (a === '--size') opt.size = args[++i];
  else if (a === '--scale') {
    opt.scale = Number(args[++i]);
    if (!Number.isFinite(opt.scale) || opt.scale <= 0) throw Error('--scale must be a positive finite number');
  } else if (a === '--contrast') opt.contrast = args[++i];
  else if (a === '--forced') opt.forcedColors = 'active';
  else if (a === '--reduced-motion') opt.reducedMotion = 'reduce';
  else if (a === '--full') opt.full = true;
  else if (a === '--wait') opt.wait = Number(args[++i]);
  else opt.targets.push(a);
}

const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
let base = '';
let server;
if (opt.static) {
  const root = resolve(opt.static);
  server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    try {
      const body = await readFile(join(root, path === '/' ? 'index.html' : path));
      res.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404).end('not found');
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
}

const [width, height] = opt.size.split('x').map(Number);
mkdirSync(opt.out, { recursive: true });
const browser = await chromium.launch(process.env.ABLE_CHROMIUM ? { executablePath: process.env.ABLE_CHROMIUM } : {});
const page = await browser.newPage({
  viewport: { width, height }, deviceScaleFactor: opt.scale,
  contrast: opt.contrast, forcedColors: opt.forcedColors, reducedMotion: opt.reducedMotion,
});
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

for (const target of opt.targets) {
  const isUrl = /^https?:/.test(target);
  const url = isUrl ? target : `${base}/iframe.html?id=${target}&viewMode=story${opt.globals ? `&globals=${encodeURIComponent(opt.globals)}` : ''}`;
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(opt.wait);
  const name = (isUrl ? target.replace(/[^a-z0-9]+/gi, '-') : target) + (opt.globals ? `__${opt.globals.replace(/[^a-z0-9]+/gi, '-')}` : '');
  const file = join(opt.out, `${name}.png`);
  await page.screenshot({ path: file, fullPage: opt.full });
  console.log(file);
}
if (errors.length) console.log('page errors:\n' + [...new Set(errors)].join('\n'));
await browser.close();
server?.close();
