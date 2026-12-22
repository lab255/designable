import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { ACCENT_MATRIX } from '../../packages/design/src/tokens/accents.fixture.ts';

let browser;
before(async () => {
  browser = await chromium.launch({ executablePath: process.env.ABLE_CHROMIUM || undefined });
});
after(async () => browser?.close());

// Resolve the token independently of the layer. A double coat, a stronger
// layer colour or two overlapping gradients must all fail the same bound.
async function checkPaint(page) {
  const png = await page.screenshot();
  const result = await page.evaluate(async data => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + data;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const pixels = ctx.getImageData(0, 0, img.width, img.height).data;
    const host = document.querySelector('main');
    const sample = document.createElement('i');
    sample.style.backgroundColor = 'var(--able-color-texture-ink)';
    host.append(sample);
    const rgb = el => getComputedStyle(el).backgroundColor.match(/[\d.]+/g).map(Number);
    const ground = rgb(host);
    const ink = rgb(sample);
    sample.remove();
    if (ground.length !== 3 || ink.length !== 4 || !ink[3]) throw Error('Missing ground or ink');
    const worst = ground.map((v, i) => Math.round(v + (ink[i] - v) * ink[3]));
    let peak = 0, excess = 0, pixel, low = Infinity;
    for (let i = 0; i < pixels.length; i += 4) {
      let distance = 0;
      for (let j = 0; j < 3; j++) {
        const delta = Math.abs(pixels[i+j] - ground[j]);
        distance = Math.max(distance, delta);
        excess = Math.max(excess, delta - Math.abs(worst[j] - ground[j]));
      }
      low = Math.min(low, distance);
      if (distance > peak) {
        peak = distance;
        pixel = Array.from(pixels.slice(i, i+3));
      }
    }
    return { ground, ink, worst, pixel, low, peak, excess };
  }, png.toString('base64'));
  assert.ok(result.excess <= 1, 'Ink exceeds one coat ' + JSON.stringify(result));
  assert.ok(result.peak > result.low, 'Missing or uniform texture ' + JSON.stringify(result));
}

const viewport = { width: 224, height: 224 };
test('a second coat at grid intersections breaks the paint bound', async () => {
  const page = await browser.newPage({ viewport });
  try {
    await page.setContent(`<style>
      main { --able-color-texture-ink: rgb(0 0 0 / 8%); position:absolute; inset:0; background:white }
      main::before, main::after { content:""; position:absolute; inset:0;
        background:var(--able-color-texture-ink); mask:linear-gradient(black 1px, transparent 1px) 0 0/16px 16px }
      main::after { mask-image:linear-gradient(to right, black 1px, transparent 1px) }
    </style><main></main>`);
    await assert.rejects(checkPaint(page), /Ink exceeds one coat/);
    await page.addStyleTag({ content: 'main::after { content:none }' });
    await checkPaint(page);
  } finally { await page.close(); }
});

test('page and band masks stay within one coat on both schemes', async t => {
  const { createKit, kitRootProps, renderTokens } = await import('../../packages/design/dist/index.js');
  const page = await browser.newPage({ viewport });
  try {
    await page.setContent('<style>body { margin:0 } main { height:100vh; position:relative; isolation:isolate }</style>');
    await page.addStyleTag({ path: fileURLToPath(new URL('../../packages/design/dist/styles.css', import.meta.url)) });
    let count = 0;
    for (const kind of ['dots', 'grid', 'grain'])
      for (const intensity of ['subtle', 'regular', 'strong'])
        for (const scheme of ['light', 'dark'])
          for (const band of [false, true]) {
            const accent = ACCENT_MATRIX[count++ % ACCENT_MATRIX.length];
            const kit = createKit({ accent, purpose: 'marketing', texture: { kind, intensity, page: !band },
              canvas: { light: '#FBF8F3', dark: '#15130F' } });
            const attrs = kitRootProps(kit, { scheme, paint: true });
            const sheet = await page.addStyleTag({ content: renderTokens(kit) });
            await page.evaluate(({ attrs, band }) => {
              const main = document.createElement('main');
              for (const [k, v] of Object.entries(attrs)) if (v != null) main.setAttribute(k, v);
              if (band) {
                main.style.backgroundColor = 'var(--able-color-group-background)';
                main.innerHTML = '<span aria-hidden="true" inert class="able-Texture" data-ground="group"></span>';
              }
              document.body.replaceChildren(main);
            }, { attrs, band });
            await t.test([kind, intensity, scheme, band ? 'band' : 'page', accent].join(' '), () => checkPaint(page));
            await sheet.evaluate(el => el.remove());
          }
  } finally { await page.close(); }
});

test('local controls match their ground through unpainted scopes and stop at a painted kit', async () => {
  const { createKit, kitRootProps, renderTokens } = await import('../../packages/design/dist/index.js');
  const kit = createKit({ purpose: 'marketing', texture: { kind: 'dots', page: false },
    canvas: { light: '#FBF8F3', dark: '#15130F' } });
  const page = await browser.newPage({ viewport });
  try {
    await page.setContent(`<main><section style="position:relative;isolation:isolate">
      <span class="able-Texture" inert aria-hidden="true"></span>
      <button class="able-Button"></button>
      <div data-able-kit><button class="able-Button"></button></div>
      <div data-able-kit data-able-paint><button class="able-Button"></button></div>
    </section></main>`);
    await page.addStyleTag({ path: fileURLToPath(new URL('../../packages/design/dist/styles.css', import.meta.url)) });
    await page.addStyleTag({ content: renderTokens(kit) });
    for (const scheme of ['light', 'dark']) {
      const rows = await page.evaluate(attrs => {
        const main = document.querySelector('main');
        for (const [k, v] of Object.entries(attrs)) if (v != null) main.setAttribute(k, v);
        const [local, nested, painted] = main.querySelectorAll('button');
        const host = main.firstElementChild;
        const layer = host.firstElementChild;
        const bg = el => getComputedStyle(el).backgroundColor;
        return ['group', 'window', null].map(ground => {
          host.style.backgroundColor = 'var(--able-color-' + (ground || 'window') + '-background)';
          if (ground) layer.dataset.ground = ground;
          else delete layer.dataset.ground;
          return { expected: bg(host), local: bg(local), nested: bg(nested), painted: bg(painted) };
        });
      }, kitRootProps(kit, { scheme }));
      assert.notEqual(rows[0].expected, rows[1].expected);
      for (const row of rows) {
        assert.equal(row.local, row.expected);
        assert.equal(row.nested, row.expected);
        assert.equal(row.painted, 'rgba(0, 0, 0, 0)');
      }
    }
  } finally { await page.close(); }
});

// Tracks, wells and glyph buttons have no text strokes to sample. Compare
// their interiors with the page mask absent, as drawn and fully open. The
// last pass puts ink under even a two-pixel rail between grid lines.
async function controlPixels(page) {
  const capture = async mode => {
    await page.evaluate(mode => document.body.className = mode, mode);
    return (await page.screenshot({ animations: 'disabled' })).toString('base64');
  };
  const images = [await capture('off'), await capture('pattern'), await capture('full')];
  return page.evaluate(async images => {
    const canvas = document.createElement('canvas');
    canvas.width = innerWidth;
    canvas.height = innerHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const [off, pattern, full] = await Promise.all(images.map(async data => {
      const image = new Image();
      image.src = 'data:image/png;base64,' + data;
      await image.decode();
      ctx.drawImage(image, 0, 0);
      return ctx.getImageData(0, 0, innerWidth, innerHeight).data;
    }));
    const changes = (x, y) => {
      const start = (Math.floor(y) * innerWidth + Math.floor(x)) * 4;
      return [start, start+1, start+2].some(i => off[i] !== pattern[i] || off[i] !== full[i]);
    };
    const failures = [];
    for (const host of document.querySelectorAll('main')) {
      const box = host.getBoundingClientRect();
      if (!changes(box.x, box.y)) throw Error('Missing texture behind controls');
      for (const el of host.querySelectorAll('[data-sample]')) {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height || r.bottom > box.bottom || r.right > box.right)
          throw Error('Missing or clipped ' + el.className);
        const y = r.y + r.height / 2;
        for (let x = r.x + r.width * .3; x < r.x + r.width * .7; x++)
          if (changes(x, y)) {
            failures.push([host.dataset.test, el.className]);
            break;
          }
      }
    }
    return failures;
  }, images);
}

test('texture never shows through tracks, field wells or icon controls', async () => {
  const { createKit, kitRootProps, renderTokens } = await import('../../packages/design/dist/index.js');
  const page = await browser.newPage({ viewport: { width: 960, height: 900 }, reducedMotion: 'reduce' });
  try {
    await page.setContent(`<style>
      body { margin:0; display:grid; grid-template-columns:repeat(3,1fr) }
      main { display:grid; grid-template-columns:repeat(2,1fr); align-items:center; padding:12px; height:300px }
      .off main::before { visibility:hidden }
      .full main::before { mask-image:none }
    </style><template>
      <div class="able-Switch"><label class="able-Switch-button"><span data-sample class="able-Switch-track"></span></label></div>
      <div class="able-Field able-Slider"><div data-sample class="able-Slider-track"></div></div>
      <div class="able-ProgressBar"><div data-sample class="able-ProgressBar-track"></div></div>
      <div data-sample class="able-ProgressCircle"><svg viewBox="0 0 32 32" fill="none"><circle class="able-ProgressCircle-track" cx="16" cy="16" r="14"/></svg></div>
      <div class="able-Field"><div data-sample class="able-Field-control"></div></div>
      <button data-sample class="able-HelpTip"></button>
      <div class="able-Checkbox"><label class="able-Checkbox-button"><span data-sample class="able-Checkbox-box"></span></label></div>
      <div class="able-Radio"><label class="able-Radio-button"><span data-sample class="able-Radio-box"></span></label></div>
      <div data-sample class="able-SegmentedControl"></div>
    </template>`);
    await page.addStyleTag({ path: fileURLToPath(new URL('../../packages/design/dist/styles.css', import.meta.url)) });
    for (const kind of ['dots', 'grid', 'grain'])
      for (const intensity of ['subtle', 'regular', 'strong']) {
        const kit = createKit({ texture: { kind, intensity }, relief: 'inset' });
        await page.addStyleTag({ content: renderTokens(kit) });
        await page.evaluate(({ attrs, test }) => {
          const main = document.createElement('main');
          for (const [key, value] of Object.entries(attrs)) if (value != null) main.setAttribute(key, value);
          main.dataset.test = test;
          main.append(document.querySelector('template').content.cloneNode(true));
          document.body.append(main);
        }, { attrs: kitRootProps(kit, { scheme: 'auto', paint: true }), test: kind + '-' + intensity });
      }
    const broken = await page.addStyleTag({ content: '.able-ProgressBar { background:transparent!important }' });
    assert.equal((await controlPixels(page)).filter(([, name]) => name === 'able-ProgressBar-track').length, 9);
    await broken.evaluate(el => el.remove());
    for (const colorScheme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme });
      assert.deepEqual(await controlPixels(page), []);
    }
  } finally { await page.close(); }
});
