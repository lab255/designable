import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';

export const viewport = { width: 1280, height: 900 };

// Executed in the iframe. Only explicit Storybook globals override requested dials.
export async function previewStatus(requested) {
  await document.fonts.ready;
  const scope = document.querySelector('#storybook-root [data-able-kit]');
  const story = window.__STORYBOOK_PREVIEW__.currentRender.story;
  const kit = {};
  for (const [key, value] of Object.entries(requested)) {
    kit[key] = story.storyGlobals?.[key] ?? value;
    if (scope?.getAttribute('data-able-' + key) !== kit[key])
      throw Error('Missing or unexpected preview kit ' + key + ' (expected ' + kit[key] + ')');
  }
  const pinned = Object.keys(story.storyGlobals ?? {}).length ? story.storyGlobals : undefined;
  return {kit, pinned, play: !!story.playFunction, status: window.auditStatus, addon: window.addon, error: window.auditError};
}

export async function withBook(directory, run) {
  const root = resolve(directory);
  const stories = Object.values(JSON.parse(await readFile(resolve(root, 'index.json'))).entries)
    .filter(entry => entry.type === 'story').map(entry => entry.id).sort();
  const types = { '.html':'text/html', '.js':'text/javascript', '.mjs':'text/javascript',
    '.json':'application/json', '.css':'text/css', '.svg':'image/svg+xml', '.woff2':'font/woff2' };
  const server = createServer(async (req, res) => {
    try {
      const file = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
      if (!file.startsWith(root + sep)) throw Error();
      const body = await readFile(file);
      res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream', 'Cache-Control':'max-age=3600' }).end(body);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.ABLE_CHROMIUM || undefined });
    const context = await browser.newContext({ viewport });
    context.setDefaultTimeout(15000);
    await context.addInitScript(() => {
      // Install before the first synchronous render, including stories without a play function.
      // Storybook userEvent can leave a visually hidden radio matching
      // :focus-visible after a pointer click. Preserve the last input modality.
      for (const event of ['pointerdown','mousedown','keydown']) {
        window.addEventListener(event,()=>{ window.auditInput=event; },true);
      }
      let channel;
      Object.defineProperty(window, '__STORYBOOK_ADDONS_CHANNEL__', {
        configurable: true, get: () => channel,
        set(value) {
          channel = value;
          value?.on('storyFinished', event => { window.auditStatus = event.status;
            window.addon = event.reporters.filter(r=>r.type==='a11y').flatMap(r=>
              r.result?.violations?.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}))||[]); });
          value?.on('playFunctionThrewException', error => { window.auditError = (error?.message || JSON.stringify(error) || String(error)).slice(0,1200); });
        }
      });
    });
    async function open(page, id, language='friendly', purpose='product', scheme='light', play=true) {
      const params = new URLSearchParams({ id, viewMode:'story', globals:`language:${language};purpose:${purpose};scheme:${scheme}` });
      if (!play) params.set('embed','true');
      await page.goto(`http://127.0.0.1:${server.address().port}/iframe.html?${params}`, { waitUntil:'domcontentloaded' });
      await page.waitForFunction(() => !!window.auditStatus);
      return page.evaluate(previewStatus, {language,purpose,scheme});
    }
    await run({ stories, context, open });
  } finally { await browser?.close(); server.close(); }
}
