import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { fileURLToPath } from 'node:url';

let browser;
before(async () => {
  browser = await chromium.launch({ executablePath: process.env.ABLE_CHROMIUM || undefined });
});
after(async () => browser?.close());

async function inspect(style, forced = false, html = '<span>Save</span>') {
  const page = await browser.newPage({ forcedColors: forced ? 'active' : 'none', colorScheme: 'light' });
  try {
    await page.setContent(`<style>
      body{background:white}
      button{position:relative;isolation:isolate;width:120px;height:40px;color:white;background:white;border:0}
      button::after{content:"";position:absolute;inset:0;z-index:-1;background:black}
      ${style}
    </style><main data-able-kit><button ${html.includes('able-Segment-indicator') ? 'class="able-Segment-button" data-selected' : ''}>${html}</button></main>`);
    await page.addScriptTag({ path: fileURLToPath(new URL('probes.js', import.meta.url)) });
    return await page.evaluate((forced) => window.probes.inspect(forced), forced);
  } finally {
    await page.close();
  }
}

test('pressed inset behind a descendant label supplies the backing and edge', async () => {
  const r = await inspect('button::after{inset:2px;border:1px solid black}');
  assert.equal(r.text[0].ratio, 21);
  assert.equal(r.targets[0].ink, 21);
  assert.equal(r.boundaries[0].fill, 21);
  assert.equal(r.boundaries[0].border, 21);
});
test('uniform gradient behind text is composited over the fill', async () => {
  const r = await inspect('button::after{background-image:linear-gradient(white,white)}');
  assert.equal(r.text[0].ratio, 1);
});
test('two translucent layers composite in stacking order', async () => {
  const r = await inspect(
    'button::before{content:"";position:absolute;inset:0;z-index:-2;background:black}button::after{background:rgba(255,255,255,.5)}',
  );
  assert.ok(Math.abs(r.text[0].ratio - 3.95) < 0.05);
});
for (const [name, style] of Object.entries({
  'positive overlay': 'button::after{z-index:1}',
  'unisolated parent': 'button{isolation:auto}',
  stripe: 'button::after{width:20px}',
  'misses the label': 'button::after{left:8px}button span{position:absolute;left:1px}',
  'transparent focus ring': 'button::after{background:transparent;outline:2px solid black}',
  'missing generated content': 'button::after{content:none}',
  'masked decoration': 'button::after{clip-path:circle(10%)}',
}))
  test(name + ' does not supply a fill', async () => {
    const r = await inspect(style);
    assert.equal(r.text[0].ratio, 1);
    assert.equal(r.boundaries[0].fill, 1);
  });
test('forced palette uses the generated system-colour fill', async () => {
  const r = await inspect(
    'button{forced-color-adjust:none;color:ButtonFace;background:ButtonFace}button::after{background:ButtonText}',
    true,
  );
  assert.ok(r.targets[0].ink >= 4.5);
  assert.ok(r.boundaries[0].fill >= 3);
});
test('selected indicator paints behind positioned segment content', async () => {
  const r = await inspect(
    `
    button::after{content:none}
    .able-Segment-indicator,.able-Segment-indicator::before{position:absolute;inset:0}
    .able-Segment-indicator::before{content:"";background:black}
    .able-Segment-content{position:relative}
  `,
    false,
    '<span hidden><input type="radio"></span><span class="able-Segment-indicator"></span><span class="able-Segment-content">Save</span>',
  );
  assert.equal(r.text[0].ratio, 21);
  assert.equal(r.targets[0].ink, 21);
});

test('a pointer-focused radio proxy does not supply a false keyboard stop', async () => {
  const page = await browser.newPage();
  try {
    await page.setContent(`<style>
      label { display: inline-block; padding: 10px; }
      input { position:absolute;clip-path:inset(50%);width:1px;height:1px }
      label:focus-within span { outline: 3px solid black }
    </style><main data-able-kit><label><input type="radio"><span>Monthly</span></label></main>`);
    await page.addScriptTag({ path: fileURLToPath(new URL('probes.js', import.meta.url)) });
    await page.locator('input').focus();
    assert.equal(
      await page.evaluate(() => {
        window.auditInput = 'mousedown';
        return probes.openingFocus();
      }),
      null,
    );
    await page.evaluate(() => {
      const start = document.createElement('span');
      start.tabIndex = -1;
      document.body.prepend(start);
      start.focus();
      start.remove();
    });
    await page.keyboard.press('Tab');
    const stop = await page.evaluate(() => probes.focus(true));
    assert.equal(stop.ring, 'span');
    assert.equal(stop.obscured, false);
    await page.addStyleTag({ content: 'label:focus-within span { outline: 3px none }' });
    assert.equal(await page.evaluate(() => probes.focus(true).ring), null);
  } finally {
    await page.close();
  }
});

test('inline prose exception keeps the standalone return link measurable', async () => {
  const page = await browser.newPage();
  try {
    await page.setContent(`<main data-able-kit>
      <h1 tabindex="-1">Projects</h1>
      <p>See <a href="#note">figures</a> for details.</p>
      <li>Results <a href="#ref" style="display:inline-grid">↩</a></li>
    </main>`);
    await page.addScriptTag({ path: fileURLToPath(new URL('probes.js', import.meta.url)) });
    const links = await page.evaluate(() => probes.inspect().targets);
    assert.deepEqual(
      links.map((t) => [t.name, t.inlineLink]),
      [
        ['figures', true],
        ['↩', false],
      ],
    );
  } finally {
    await page.close();
  }
});

test('read-only evidence requires exposed semantics, a label and visible values', async () => {
  const page = await browser.newPage();
  try {
    await page.setContent(`<main data-able-kit style="color:black;background:white">
      <label for="first">Name</label>
      <div class="able-Field-control"><input id="first" readonly value="Ana"></div>
      <div class="able-Field-control"><input readonly value="Ana"></div>
      <div class="able-Field-control" data-readonly><input value="Ana"></div>
    </main>`);
    await page.addScriptTag({ path: fileURLToPath(new URL('probes.js', import.meta.url)) });
    const values = await page.evaluate(() => probes.inspect().boundaries
      .filter(b => b.id === 'able-Field-control').map(b => b.readonlyInk));
    assert.deepEqual(values, [21, 0, undefined]);
  } finally {
    await page.close();
  }
});

test('a range without visible ends needs distinct ink and exposed selection', async () => {
  const page = await browser.newPage();
  try {
    await page.setContent(`<main data-able-kit class="able-RangeCalendar" style="color:black;background:white">
      <div class="able-Calendar-cell"><span class="able-Calendar-day">1</span></div>
      <div aria-selected="true"><button data-selected class="able-Calendar-cell" style="background:white">
        <span class="able-Calendar-day" style="color:blue">2</span>
      </button></div>
    </main>`);
    await page.addScriptTag({ path: fileURLToPath(new URL('probes.js', import.meta.url)) });
    const day = () => page.evaluate(() => probes.inspect().boundaries[0].range);
    const selected = await day();
    assert.ok(selected.distinct && selected.marked && !selected.both && selected.ink >= 4.5);
    await page.evaluate(() => {
      document.querySelector('button span').style.color = 'black';
      document.querySelector('[aria-selected]').removeAttribute('aria-selected');
    });
    const missing = await day();
    assert.ok(!missing.distinct && !missing.marked);
  } finally {
    await page.close();
  }
});

test('edge classification keeps inputs, choice controls and selected states essential', async () => {
  const page = await browser.newPage();
  try {
    await page.setContent(`<main data-able-kit>
      <input value="Find">
      <button role="checkbox">Check</button><button role="radio">Radio</button>
      <button role="slider">Slide</button><button role="switch">Power</button>
      <button aria-pressed="true">Bold</button>
      <button>Continue</button></main>`);
    await page.addScriptTag({ path: fileURLToPath(new URL('probes.js', import.meta.url)) });
    const edges = await page.evaluate(() => probes.inspect().boundaries);
    assert.deepEqual(
      edges.map((b) => b.essential),
      [true, true, true, true, true, true, false],
    );
    await page.emulateMedia({ contrast: 'more' });
    assert.ok(await page.evaluate(() => probes.inspect().boundaries.every((b) => b.high)));
  } finally {
    await page.close();
  }
});

test('a sticky bar may cover scrolled content but must leave the hash and focus visible', async () => {
  const page = await browser.newPage();
  try {
    await page.setContent(`<style>html{font-size:200%}body{margin:0}header{position:sticky;top:0;background:white;height:4rem}section{height:120vh}</style>
      <main data-able-kit><header>Header</header><section></section><button id="note">Notes</button><section></section></main>`);
    await page.addScriptTag({ path: fileURLToPath(new URL('probes.js', import.meta.url)) });
    await page.evaluate(() => {
      location.hash = 'note';
      document.querySelector('button').focus();
    });
    assert.equal(await page.evaluate(() => probes.hashCover()), 'button under header');
    assert.equal(
      await page.evaluate(() => probes.stickyCover(document.activeElement)),
      'button under header',
    );
    await page.addStyleTag({ content: 'button{scroll-margin-top:5rem}' });
    assert.equal(await page.evaluate(() => probes.hashCover()), null);
    assert.equal(await page.evaluate(() => probes.stickyCover(document.activeElement)), null);
  } finally {
    await page.close();
  }
});

async function outlines(body, css = '') {
  const page = await browser.newPage({ contrast: 'more' });
  try {
    await page.setContent(`<style>
      main { --able-stroke-hairline:1px; background:white }
      [data-selected] { position:relative; height:30px; background:#eee }
      [data-selected]::after { content:""; position:absolute; inset:0; border:1px solid black }
      [data-selected] + [data-selected]::after { border-top:none }
      [data-selected]:has(+ [data-selected])::after { border-bottom:none; bottom:-1px }
      table { border-spacing:0 }
      td { padding:0 }
      .able-Calendar-cell::before { content:""; position:absolute; inset:0; border:1px solid black; border-inline-width:0 }
      [data-selection-start]::before { border-inline-start-width:1px }
      [data-selection-end]::before { border-inline-end-width:1px }
      ${css}
    </style><main data-able-kit>${body}</main>`);
    await page.addScriptTag({ path: fileURLToPath(new URL('probes.js', import.meta.url)) });
    return await page.evaluate(() =>
      probes
        .inspect()
        .boundaries.map((b) => b.run)
        .filter(Boolean),
    );
  } finally {
    await page.close();
  }
}

test('selected siblings share a closed perimeter across a hairline', async () => {
  for (const type of ['ListBoxItem', 'MenuItem', 'Tree-item']) {
    const row = '<div class="able-' + type + '" tabindex="-1" data-selected>Item</div>';
    const [run] = await outlines(row.repeat(3), '[data-selected]+[data-selected]{margin-top:1px}');
    assert.equal(run.length, 3);
    assert.deepEqual(run.problems, []);
  }
});
test('a missing side, missing end cap, gap or inadequate tint contrast fails', async () => {
  const row = '<div class="able-ListBoxItem" role="option" data-selected>Item</div>';
  for (const [count, css] of [
    [2, '[data-selected]:first-child::after{border-inline-end:none}'],
    [1, '[data-selected]::after{border-top:0}'],
    [2, '[data-selected]+[data-selected]{margin-top:4px}'],
    [2, '[data-selected]::after{border-color:#888} [data-selected]{background:#aaa}'],
    [2, '[data-selected]::after{border-color:#eee} [data-selected]{background:black}'],
  ])
    assert.ok((await outlines(row.repeat(count), css))[0].problems.length, css);
});

test('open calendar range caps need a continuation in the next or preceding week', async () => {
  const day = (flag) =>
    '<td><div role="button" data-selected class="able-Calendar-cell" ' + flag + '>18</div></td>';
  const week = (days) => '<tr>' + days + '</tr>';
  const calendar = (weeks) => '<table class="able-RangeCalendar"><tbody>' + weeks + '</tbody></table>';
  const first = week(day('data-selection-start') + day(''));
  const last = week(day('') + day('data-selection-end'));
  assert.deepEqual(
    (await outlines(calendar(first + last))).map((r) => r.problems),
    [[], []],
  );
  assert.ok((await outlines(calendar(first)))[0].problems.length);
  assert.ok((await outlines(calendar(last)))[0].problems.length);
});
