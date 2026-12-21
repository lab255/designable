import { withBook } from '../a11y/browser.mjs';
import { classify, openedOverlay } from './classify.mjs';
import { agentFrames, readingChecks, setFrame } from './states.mjs';
import { parseArgs } from 'node:util';
import { mkdirSync, readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const string = { type: 'string' },
  flag = { type: 'boolean' };
const { values: o } = parseArgs({
  options: {
    'self-test': flag,
    static: string,
    match: string,
    target: string,
    workers: string,
    out: string,
    limit: string,
    all: flag,
    full: flag,
    narrow: flag,
    dark: flag,
    shots: flag,
    wrap: string,
    url: { ...string, multiple: true },
  },
});
if (o['self-test']) {
  const { selfTest } = await import('./self-test.mjs');
  const browser = await chromium.launch({ executablePath: process.env.ABLE_CHROMIUM || undefined });
  try {
    await selfTest(await browser.newPage());
  } finally { await browser.close(); }
  process.exit(0);
}
const out = o.out || '.cache/layout-shift';
const baseline = JSON.parse(readFileSync(new URL('baseline.json', import.meta.url)));
const variants = o.all
  ? ['technical', 'friendly'].flatMap((l) => ['marketing', 'product', 'machine'].map((p) => [l, p]))
  : [['friendly', 'product']];
const results = [];
const limit = o.full ? Infinity : Number(o.limit || 1);
if (o.wrap && !['inline', 'grid', 'flex', 'portal'].includes(o.wrap))
  throw Error('Expected --wrap inline, grid, flex or portal');
if (
  !Number.isInteger(Number(o.workers ?? 6)) ||
  +o.workers <= 0 ||
  (!o.full && !Number.isInteger(limit)) ||
  !(limit > 0)
)
  throw Error('Expected positive workers and limit');
mkdirSync(out, { recursive: true });
writeFileSync(out + '/cases.jsonl', '');
async function run({ stories = [], context, open }) {
  await context.addInitScript({ path: fileURLToPath(new URL('probe.js', import.meta.url)) });
  const queue = [
    ...stories
      .filter((id) => new RegExp(o.match || '.').test(id))
      .flatMap((id) => variants.map((v) => [id, ...v])),
    ...(o.url || []).map((url) => [url]),
  ];
  if (!queue.length) throw Error('No cases');
  const total = queue.length;
  console.log(total, 'cases');
  await Promise.all(
    Array.from({ length: Math.min(total, +o.workers || 6) }, async () => {
      while (queue.length) {
        const [id, language, purpose] = queue.shift();
        const key = [id, language, purpose].filter(Boolean).join('/');
        const result = {
          id,
          key,
          actions: 0,
          targets: 0,
          attempts: [],
          issues: [],
          skips: [],
          measurements: [],
        };
        // App preferences can propagate to another tab via storage events.
        const isolated = !language && (await context.browser().newContext());
        if (isolated)
          await isolated.addInitScript({ path: fileURLToPath(new URL('probe.js', import.meta.url)) });
        const page = await (isolated || context).newPage();
        page.setDefaultTimeout(15000);
        await page.setViewportSize({ width: o.narrow ? 320 : 1280, height: 900 });
        page.on('dialog', (d) => d.dismiss());
        const capture = (flow) =>
          page.evaluate(async (flow) => {
            await shift.settle();
            return shift.snapshot(flow);
          }, flow);
        const load = async (play = true) => {
          if (language) {
            const status = await open(page, id, language, purpose, o.dark ? 'dark' : 'light', play);
            if (status.pinned) result.pinned = status.pinned;
            result.play = !!status.play;
            result.addon = status.addon;
            if (status.error || (status.status !== 'success' && !status.addon?.length))
              result.playError = status.error?.slice(0, 200) || status.status;
            return status.play;
          }
          const response = await page.goto(id, { waitUntil: 'domcontentloaded' });
          if (!response?.ok()) throw Error('HTTP ' + response?.status());
          await page.waitForFunction(() => document.body.innerText.trim().length > 0);
        };
        const record = (before, after, action, t = {}) => {
          result.actions++;
          const documentHeight = [before.documentHeight, after.documentHeight];
          const issues = classify(before.boxes, after.boxes, action, t.path, documentHeight);
          if (t.path) {
            const rect = (box) => box && [box.x, box.y, box.w, box.h];
            result.measurements.push({
              action,
              target: t.path,
              from: rect(before.boxes[t.path]),
              to: rect(after.boxes[t.path]),
              documentHeight,
              openedOverlay: o.wrap === 'portal' ? openedOverlay(before.boxes, after.boxes) : undefined,
            });
          }
          if (issues.length) result.issues.push({ action, target: t.path, label: t.label, issues });
        };
        async function prepare() {
          await page.evaluate(async (mode) => {
            if (mode === 'portal') {
              // Even a zero-size portal wrapper takes a gap in a flex page.
              document.body.style.setProperty('display', 'flex', 'important');
              document.body.style.flexDirection = 'column';
              document.body.style.gap = '1rem';
              document.querySelector('#storybook-root').style.minBlockSize = '100dvh';
            } else if (mode) {
              const el = document.querySelector(
                '.able-Accordion,.able-Disclosure,.able-Tree,.able-DataGrid,.able-Tabs,.able-SettingList',
              );
              if (!el) throw Error('No shrink-wrap fixture');
              const frame = document.querySelector('.sb-single,.sb-full') || el.parentElement;
              const wrapper = document.createElement('div');
              wrapper.style.cssText =
                'width:100%;display:' +
                {
                  inline: 'block',
                  flex: 'flex;justify-content:center;align-items:start',
                  grid: 'grid;grid-template-columns:fit-content(100%);justify-content:center',
                }[mode];
              const item = document.createElement('div');
              item.style.cssText = 'max-width:100%;display:inline-block;vertical-align:top';
              frame.append(wrapper);
              wrapper.append(item);
              item.append(el);
              for (const c of frame.children) if (c !== wrapper) c.style.display = 'none';
              for (const node of [el, ...el.querySelectorAll('*')]) shift.keys.delete(node);
              document.body.style.setProperty('display', 'block', 'important');
            }
            await shift.settle();
          }, o.wrap);
          return page.evaluate((filter) => shift.targets(filter), o.target);
        }
        try {
          const play = await load(false);
          const [initial, fonts, late] = await page.evaluate(() =>
            Promise.race([
              shift.load,
              new Promise((_, reject) => setTimeout(() => reject(Error('No first paint')), 5000)),
            ]),
          );
          record(initial, fonts, 'load-fonts');
          record(fonts, late, 'load-1s');
          const { agentStates: states, flow = [] } = language && !o.wrap ? await page.evaluate(() => {
            const params = window.__STORYBOOK_PREVIEW__.currentRender.story.parameters.layoutShift;
            return { agentStates: params?.agentStates, flow: params?.flow };
          }) : {};
          if (states !== undefined) {
            const frames = agentFrames(states);
            const reading = (before, after, action, middle = false) => {
              for (const check of readingChecks(before, after, middle)) {
                (result.reading ??= []).push({ action, ...check });
                if (!check.failed) continue;
                const { kind, path, reason, from, to } = check;
                const dy = to === null ? null : Math.round((to - from) * 1000) / 1000;
                result.issues.push({ action, issues: [{
                  kind, path, element: before.boxes[path].name, reason, delta: [0, dy, 0, 0],
                }] });
              }
            };
            let previous;
            let replayTo = 0;
            result.states = [];
            if (flow.length) result.flow = flow;
            for (const [index, frame] of frames.entries()) {
              await page.evaluate(setFrame, frame.args);
              const current = await capture(flow);
              result.states.push(frame.name);
              if (previous) {
                record(previous, current, frame.action);
                reading(previous, current, frame.action);
                if (Object.values(previous.threads).some(t => t.range > 4)) replayTo = index;
              }
              previous = current;
              if (o.shots) await page.screenshot({
                path: out + '/' + key.replace(/[^\w-]/g, '_') + '-state-' + result.states.length + '.png',
              });
            }
            // Never scroll the primary run. Its shots, end-follow checks and
            // geometry must describe the same uninterrupted conversation.
            if (replayTo) {
              await load(false);
              await page.evaluate(setFrame, frames[0].args);
              await capture(flow);
              for (const frame of frames.slice(1, replayTo + 1)) {
                const before = await page.evaluate(flow => shift.middle(flow), flow);
                await page.evaluate(setFrame, frame.args);
                reading(before, await capture(flow), frame.action, true);
              }
            }
          }
          if ((play || states) && !o.wrap) await load(!!play);
          let candidates = await prepare();
          result.targets = candidates.length;
          for (let i = 0; i < Math.min(limit, result.targets); i++) {
            if (i) {
              await page.mouse.move(0, 0);
              await load(!o.wrap);
              candidates = await prepare();
            }
            const t = candidates[i];
            if (!t) {
              result.skips.push('Missing target ' + i);
              continue;
            }
            const handle = (await page.evaluateHandle((p) => shift.nodes.get(p), t.path)).asElement();
            await handle.evaluate(async (el) => {
              el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
              await shift.settle();
            });
            const point = await handle.evaluate((el) => {
              const r = el.getBoundingClientRect();
              for (const fx of [0.5, 0.2, 0.8]) {
                const x = r.left + r.width * fx,
                  y = r.top + r.height / 2;
                const hit = document.elementFromPoint(x, y);
                if (hit && (el.contains(hit) || hit.contains(el))) return { x, y };
              }
            });
            if (!point) {
              // Offscreen skip links and covered controls can still receive keyboard focus.
              const before = await capture();
              await page.keyboard.press('Pause');
              const focusable = await handle.evaluate((el) => {
                (el.control || el).focus({ preventScroll: true });
                return el.contains(document.activeElement);
              });
              if (focusable) record(before, await capture(), 'focus', t);
              result.skips.push(t.path);
              continue;
            }
            result.attempts.push(t.path);
            const base = await capture();
            const shot = async (suffix) => {
              if (o.shots)
                await page.screenshot({
                  path: out + '/' + key.replace(/[^\w-]/g, '_') + '-' + i + '-' + suffix + '.png',
                });
            };
            await shot('rest');
            const check = async (name) => record(base, await capture(), name, t);
            await page.mouse.move(point.x, point.y);
            await check('hover');
            await page.mouse.move(0, 0);
            // React Aria ignores modifier-only keys such as Shift. Use a
            // non-printing key with no browser action before moving focus.
            await page.keyboard.press('Pause');
            await handle.evaluate((el) => (el.control || el).focus({ preventScroll: true }));
            await check('focus');
            await page.mouse.move(point.x, point.y);
            await page.mouse.down();
            await check('press');
            const url = page.url();
            const languageBefore =
              !language && (await page.evaluate(() => document.documentElement.dataset.ableLanguage));
            await page.evaluate(() =>
              document.addEventListener(
                'click',
                (e) => {
                  if (e.target.closest('a[href]')) e.preventDefault();
                },
                { once: true },
              ),
            );
            await page.mouse.up();
            if (url !== page.url() && !(await handle.evaluate((el) => el.isConnected).catch(() => false))) {
              result.skips.push('Navigation');
              continue;
            }
            const released = await capture();
            if (
              languageBefore &&
              t.path.includes('/able-Segment[') &&
              (await page.evaluate(() => document.documentElement.dataset.ableLanguage)) !== languageBefore
            ) {
              result.skips.push('Explicit language change: ' + t.label);
              continue;
            }
            record(base, released, 'click', t);
            await shot('click');
            if (t.text && (await handle.evaluate((el) => el.isConnected && !el.readOnly))) {
              if (o.wrap === 'portal' && (await handle.getAttribute('role')) === 'combobox') {
                // Open the full collection without relying on a query returning matches.
                await page.keyboard.press('ArrowDown');
                await check('ArrowDown');
              } else {
                await page.keyboard.press('End');
                await page.keyboard.type('4');
                await check('type');
              }
              if (await handle.evaluate((el) => el.required || el.getAttribute('aria-required') === 'true'))
                await handle.fill('');
              await page.keyboard.press('Tab');
              await check('blur');
            }
          }
          if (o.wrap === 'portal' && !result.measurements.some((m) => m.openedOverlay))
            throw Error('No overlay opened. Check the story and trigger selected for --wrap portal.');
        } catch (e) {
          result.error = String(e).slice(0, 300);
        }
        await page.close();
        if (isolated) await isolated.close();
        results.push(result);
        appendFileSync(out + '/cases.jsonl', JSON.stringify(result) + '\n');
        if (results.length % 50 === 0) console.log(results.length, '/', total);
      }
    }),
  );
}
if (o.static) await withBook(o.static, run);
else {
  if (!o.url?.length) throw Error('Supply --static DIR or --url URL');
  const browser = await chromium.launch({ executablePath: process.env.ABLE_CHROMIUM || undefined });
  try {
    await run({ context: await browser.newContext() });
  } finally {
    await browser.close();
  }
}
const counts = {},
  groups = {};
let failures = 0;
const magnitude = (v) => Math.max(...v.delta.map(Math.abs));
for (const r of results.sort((a, b) => a.key.localeCompare(b.key))) {
  if (r.error || r.playError) {
    failures++;
    console.error(r.key, r.error || r.playError);
  }
  for (const event of r.issues)
    for (const v of event.issues) {
      counts[v.kind] = (counts[v.kind] || 0) + 1;
      const component = r.id.split('--')[0];
      (groups[component] ??= []).push({ ...v, key: r.key, action: event.action, label: event.label });
      if (!baseline[[r.key, event.action, v.kind, v.path].join('|')]) failures++;
    }
}
const headline =
  results.length +
  ' cases, ' +
  results.reduce((s, r) => s + r.actions, 0) +
  ' comparisons, ' +
  failures +
  ' failures. ' +
  JSON.stringify(counts);
const lines = [
  '# Layout stability',
  '',
  headline,
  '',
  '| Component | Worst case | Action | Element | Δ x, y, w, h (px) | Count |',
  '|---|---|---|---|---|---|',
];
for (const [component, rows] of Object.entries(groups)) {
  const worst = rows.sort((a, b) => magnitude(b) - magnitude(a))[0];
  lines.push(
    '| ' +
      [
        component,
        worst.key,
        worst.action + ' ' + (worst.label?.replace(/\s+/g, ' ') || ''),
        worst.element,
        worst.delta.join(', '),
        rows.length,
      ].join(' | ') +
      ' |',
  );
}
for (const r of results)
  if (r.error || r.playError) lines.push('\n- ' + r.key + ' ' + (r.error || r.playError));
const reading = results.flatMap(r => (r.reading ?? []).map(check => ({ key: r.key, ...check })));
if (reading.length) {
  lines.push('', '## Thread reading positions', '',
    '| Check | Passed | Failed | Skipped |', '|---|---:|---:|---:|');
  for (const kind of ['anchor', 'follow']) {
    const checks = reading.filter(c => c.kind === kind);
    const failed = checks.filter(c => c.failed).length;
    const skipped = checks.filter(c => c.skip).length;
    lines.push(`| ${kind} | ${checks.length - failed - skipped} | ${failed} | ${skipped} |`);
  }
  lines.push('');
  for (const c of reading) {
    if (c.failed || c.skip) lines.push(
      '- ' + c.key + ' ' + c.action + ' ' + c.kind + ' · ' +
      (c.reason ?? c.skip ?? (c.from + ' → ' + c.to + ' px')),
    );
  }
}
writeFileSync(out + '/summary.md', lines.join('\n') + '\n');
writeFileSync(out + '/report.json', JSON.stringify({ counts, results }));
console.log(headline);
if (failures) process.exitCode = 1;
