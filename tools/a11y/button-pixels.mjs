// Sample the rendered backing at the actual strokes of each label. CSS
// foreground colour avoids treating anti-aliased letter edges as low contrast.
import { createKit, kitRootProps, renderTokens } from '../../packages/design/dist/index.js';
import { measureLabels, failsLabel } from './label-pixels.mjs';
import { fixtures } from './control-fixtures.mjs';
import { withBook } from './browser.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
const [, , book, out = '.cache/button-pixels'] = process.argv;
if (!book) throw Error('Supply a static Storybook directory');
mkdirSync(out, { recursive: true });
const grounds = {
  default: {},
  warm: { canvas: { light: '#FBF8F3', dark: '#15130F' } },
  ...Object.fromEntries(['dots', 'grid', 'grain'].flatMap(kind =>
    ['subtle', 'regular', 'strong'].map(intensity => [kind + '-' + intensity, { texture: { kind, intensity } }]),
  )),
};
const combinations = 36 * Object.keys(grounds).length;
const rows = [];
let openPasses = 0;
const modes = ['standard', 'more', 'forced'];
const states = [
  'rest',
  'hovered',
  'pressed',
  'hovered-pressed',
  'disabled',
  'selected',
  'selected-hovered',
  'selected-pressed',
  'selected-hovered-pressed',
  'selected-disabled',
];
await withBook(book, async ({ context, open }) => {
  const queue = ['technical', 'friendly'].flatMap((language) =>
    ['marketing', 'product', 'machine'].flatMap((purpose) =>
      ['light', 'dark'].flatMap((scheme) =>
        ['flat', 'pop', 'inset'].flatMap(relief =>
          Object.keys(grounds).map(ground => ({ language, purpose, scheme, relief, ground })),
        ),
      ),
    ),
  );
  await Promise.all(
    Array.from({ length: 2 }, async () => {
      const page = await context.newPage();
      page.setDefaultTimeout(45000);
      await page.setViewportSize({ width: 1780, height: (15 + fixtures.length) * 76 + 120 });
      while (queue.length) {
        const kit = queue.shift();
        const { language, purpose, scheme, relief, ground } = kit;
        const design = createKit({ language, purpose, relief, ...grounds[ground] });
        const attrs = kitRootProps(design, { scheme, paint: true });
        await page.emulateMedia({ forcedColors: 'none', colorScheme: scheme, reducedMotion: 'reduce' });
        if (page.url() === 'about:blank')
          await open(page, 'components-button--primary', language, purpose, scheme, false);
        const url = new URL(page.url());
        url.searchParams.set(
          'globals',
          'language:' + language + ';purpose:' + purpose + ';scheme:' + scheme + ';relief:' + relief,
        );
        await page.goto(url.href);
        await page.waitForFunction(() => window.auditStatus);
        await page.addStyleTag({ content: renderTokens(design) });
        await page.evaluate(
          async ({ attrs, fixtures, states }) => {
            const template = document.querySelector('#storybook-root button.able-Button');
            const host = template.closest('[data-able-kit]');
            for (const key of ['language', 'purpose', 'scheme', 'relief']) {
              const name = 'data-able-' + key;
              if (host.getAttribute(name) !== attrs[name]) throw Error('Unexpected ' + key);
            }
            for (const [key, val] of Object.entries(attrs))
              if (val != null) host.setAttribute(key, val);
            const grid = document.createElement('div');
            host.replaceChildren(grid);
            host.style.cssText = 'display:block;width:100%;max-width:none;padding:0';
            grid.style.cssText =
              'display:grid;grid-template-columns:repeat(10,172px);place-items:center;grid-auto-rows:76px';
            for (const variant of ['solid', 'soft', 'outline', 'ghost', 'link'])
              for (const tone of ['accent', 'neutral', 'danger'])
                for (const state of states) {
                  const b = template.cloneNode(false);
                  b.removeAttribute('id');
                  Object.assign(b.dataset, { variant, tone, test: state });
                  for (const flag of state.split('-'))
                    if (flag !== 'rest') b.setAttribute('data-' + flag, '');
                  if (state.includes('selected')) b.classList.add('able-ToggleButton');
                  b.disabled = state.includes('disabled');
                  b.innerHTML = '<span data-ink class="able-Button-label">Save</span>';
                  grid.append(b);
                }
            for (const [component, variant, html, tone = 'neutral'] of fixtures)
              for (const state of states) {
                const block = document.createElement('div');
                block.style.maxWidth = '160px';
                block.innerHTML = html;
                const b = block.querySelector('[data-probe]');
                Object.assign(b.dataset, { component, variant, tone, test: state });
                for (const flag of state.split('-')) if (flag !== 'rest') b.setAttribute('data-' + flag, '');
                if (!state.includes('selected')) b.querySelector('.able-Segment-indicator')?.remove();
                else if (component === 'Sidebar' || component === 'Pagination') b.setAttribute('aria-current', 'page');
                else if (component === 'FileUpload') b.setAttribute('data-drop-target', '');
                grid.append(block);
              }
            await document.fonts.ready;
          },
          { attrs, fixtures, states },
        );
        for (const mode of modes) {
          const forced = mode === 'forced';
          await page.emulateMedia({
            forcedColors: forced ? 'active' : 'none',
            contrast: mode === 'more' ? 'more' : 'no-preference',
          });
          if (
            !(await page.evaluate(
              (mode) =>
                matchMedia('(forced-colors: active)').matches === (mode === 'forced') &&
                matchMedia('(prefers-contrast: more)').matches === (mode === 'more'),
              mode,
            ))
          )
            throw Error('Wrong contrast emulation');
          const textured = await page.evaluate(async ({ ground, purpose, scheme, mode, options }) => {
            const host = document.querySelector('[data-test]').closest('[data-able-kit]');
            const layer = getComputedStyle(host, '::before');
            const active = layer.content !== 'none' && layer.display !== 'none' && layer.maskImage !== 'none';
            const expected = !!options.texture && purpose !== 'machine' && mode === 'standard';
            if (active !== expected || (active && host.dataset.ableTexture !== options.texture.kind))
              throw Error('Wrong texture on ' + ground + '/' + mode + '/' + purpose);
            if (options.canvas && mode === 'standard') {
              const rgb = options.canvas[scheme].slice(1).match(/../g).map(n => parseInt(n, 16));
              if (getComputedStyle(host).backgroundColor !== 'rgb(' + rgb.join(', ') + ')')
                throw Error('Wrong warm canvas');
            }
            await document.fonts.ready;
            await new Promise(requestAnimationFrame);
            return active;
          }, { ground, purpose, scheme, mode, options: grounds[ground] });
          if (textured) openPasses++;
          const data = await measureLabels(page, textured, (pass, images) => {
            if (language !== 'technical' || purpose !== 'product' || scheme !== 'light' || relief !== 'flat') return;
            const suffix = (ground === 'default' ? '' : '-' + ground) + '-' + mode +
              (pass === 'open' ? '-open' : '') + '.png';
            for (const [name, image] of Object.entries(images))
              writeFileSync(out + '/' + name + suffix, Buffer.from(image, 'base64'));
          });
          rows.push(...data.map((r) => ({ ...kit, mode, forced, ...r })));
          const completed = rows.length / data.length;
          if (completed % 12 === 0) console.log(completed, '/', combinations * modes.length, 'matrices');
        }
      }
      await page.close();
    }),
  );
});
console.log(openPasses, 'matrices repeated with the mask open');
rows.sort((a, b) => a.ratio - b.ratio);
writeFileSync(out + '/measurements.json', JSON.stringify(rows));
const selectedDisabled = rows.filter((r) => r.component === 'Calendar' && r.state === 'selected-disabled');
const failures = rows.filter(failsLabel);
const dateFailures = selectedDisabled.filter((r) => r.ratio < 3);
console.log(
  selectedDisabled.length,
  'selected disabled dates, minimum',
  selectedDisabled[0]?.ratio,
  dateFailures.length,
  'below 3',
);
for (const mode of modes)
  for (const disabled of [false, true])
    for (const supported of [true, false]) {
      const set = rows.filter(
        (r) => r.mode === mode && r.state.includes('disabled') === disabled && r.supported === supported,
      );
      console.log({
        mode,
        disabled,
        supported,
        count: set.length,
        belowAA: set.filter((r) => r.ratio < 4.5).length,
        belowSeven: set.filter((r) => r.ratio < 7).length,
        min: set[0].ratio,
      });
    }
const missing = rows.filter((r) => r.supported && !r.samples);
writeFileSync(out + '/failures.json', JSON.stringify([...failures, ...dateFailures], null, 2));
console.log(
  rows.length,
  'measurements,',
  failures.length,
  'enabled labels below 4.5,',
  missing.length,
  'unmeasurable',
);
if (
  rows.length !== (15 + fixtures.length) * states.length * combinations * modes.length ||
  selectedDisabled.length !== 2 * combinations * modes.length ||
  dateFailures.length ||
  failures.length ||
  missing.length
)
  process.exitCode = 1;
