// Sample the rendered backing at the actual strokes of each label. CSS
// foreground colour avoids treating anti-aliased letter edges as low contrast.
import { fixtures } from './control-fixtures.mjs';
import { withBook } from './browser.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
const [, , book, out = '.cache/button-pixels'] = process.argv;
if (!book) throw Error('Supply a static Storybook directory');
mkdirSync(out, { recursive: true });
const rows = [];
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
        ['flat', 'pop', 'inset'].map((relief) => ({ language, purpose, scheme, relief })),
      ),
    ),
  );
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      const page = await context.newPage();
      page.setDefaultTimeout(45000);
      await page.setViewportSize({ width: 1780, height: (15 + fixtures.length) * 76 + 120 });
      while (queue.length) {
        const kit = queue.shift();
        const { language, purpose, scheme, relief } = kit;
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
        await page.evaluate(
          async ({ kit, fixtures, states }) => {
            const template = document.querySelector('#storybook-root button.able-Button');
            const host = template.closest('[data-able-kit]');
            for (const [key, val] of Object.entries(kit))
              if (host.getAttribute('data-able-' + key) !== val) throw Error('Unexpected ' + key);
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
                else if (component === 'Sidebar') b.setAttribute('aria-current', 'page');
                grid.append(block);
              }
            await document.fonts.ready;
          },
          { kit, fixtures, states },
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
          await page.evaluate(async () => {
            await document.fonts.ready;
            await new Promise(requestAnimationFrame);
          });
          const capture = async () => (await page.screenshot({ animations: 'disabled' })).toString('base64');
          const ink = await capture();
          const hidden = await page.addStyleTag({
            content:
              '[data-ink]{forced-color-adjust:none!important;-webkit-text-fill-color:transparent!important;text-decoration-color:transparent!important}',
          });
          const backing = await capture();
          if (
            kit.language === 'technical' &&
            kit.purpose === 'product' &&
            kit.scheme === 'light' &&
            kit.relief === 'flat'
          ) {
            for (const [name, image] of Object.entries({ ink, backing }))
              writeFileSync(out + '/' + name + '-' + mode + '.png', Buffer.from(image, 'base64'));
          }
          await hidden.evaluate((el) => el.remove());
          const data = await page.evaluate(
            async ([ink, backing]) => {
              const canvas = document.createElement('canvas');
              canvas.width = innerWidth;
              canvas.height = innerHeight;
              const ctx = canvas.getContext('2d', { willReadFrequently: true });
              async function decode(png) {
                const img = new Image();
                img.src = 'data:image/png;base64,' + png;
                await img.decode();
                ctx.drawImage(img, 0, 0);
                return ctx.getImageData(0, 0, innerWidth, innerHeight).data;
              }
              const actual = await decode(ink),
                plain = await decode(backing);
              const lum = (rgb) =>
                rgb.reduce((sum, v, i) => {
                  const n = v / 255;
                  return (
                    sum +
                    [0.2126, 0.7152, 0.0722][i] * (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4)
                  );
                }, 0);
              return [...document.querySelectorAll('[data-test]')].map((b) => {
                const label = b.querySelector('[data-ink]');
                const r = label.getBoundingClientRect();
                if (r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight)
                  throw Error('Clipped fixture');
                ctx.clearRect(0, 0, 1, 1);
                ctx.fillStyle = getComputedStyle(label).color;
                ctx.fillRect(0, 0, 1, 1);
                const rgba = [...ctx.getImageData(0, 0, 1, 1).data];
                const alpha = rgba.pop() / 255;
                let min = Infinity,
                  background,
                  foreground,
                  samples = 0,
                  closestInkDelta = Infinity;
                for (let y = Math.floor(r.top); y < Math.ceil(r.bottom); y++)
                  for (let x = Math.floor(r.left); x < Math.ceil(r.right); x++) {
                    const i = (y * innerWidth + x) * 4;
                    const bg = [...plain.slice(i, i + 3)];
                    const diff = Math.max(...bg.map((v, j) => Math.abs(v - actual[i + j])));
                    if (diff < 3) continue;
                    samples++;
                    const fg = rgba.map((n, j) => Math.round(n * alpha + bg[j] * (1 - alpha)));
                    // Verify a solid stroke actually reached the specified ink colour.
                    closestInkDelta = Math.min(
                      closestInkDelta,
                      Math.max(...fg.map((v, j) => Math.abs(v - actual[i + j]))),
                    );
                    const a = lum(fg),
                      c = lum(bg);
                    const ratio = (Math.max(a, c) + 0.05) / (Math.min(a, c) + 0.05);
                    if (ratio < min) {
                      min = ratio;
                      background = bg;
                      foreground = fg;
                    }
                  }
                const { variant, tone, test: state } = b.dataset;
                const component =
                  b.dataset.component || (state.includes('selected') ? 'ToggleButton' : 'Button');
                const supported =
                  component !== 'ToggleButton' ||
                  (tone === 'neutral' && ['outline', 'ghost'].includes(variant));
                return {
                  component,
                  variant,
                  tone,
                  state,
                  supported,
                  samples,
                  closestInkDelta,
                  background,
                  foreground,
                  ratio: samples ? min : 1,
                };
              });
            },
            [ink, backing],
          );
          rows.push(...data.map((r) => ({ ...kit, mode, forced, ...r })));
          const completed = rows.length / data.length;
          if (completed % 12 === 0) console.log(completed, '/', 36 * modes.length, 'matrices');
        }
      }
      await page.close();
    }),
  );
});
rows.sort((a, b) => a.ratio - b.ratio);
writeFileSync(out + '/measurements.json', JSON.stringify(rows));
const selectedDisabled = rows.filter((r) => r.component === 'Calendar' && r.state === 'selected-disabled');
const failures = rows.filter((r) => r.supported && !r.state.includes('disabled') && r.ratio < 4.5);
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
  rows.length !== (15 + fixtures.length) * states.length * 36 * modes.length ||
  selectedDisabled.length !== 2 * 36 * modes.length ||
  dateFailures.length ||
  failures.length ||
  missing.length
)
  process.exitCode = 1;
