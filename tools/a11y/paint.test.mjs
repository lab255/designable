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

async function fixture(html, check, options = {}) {
  const page = await browser.newPage(options);
  try {
    await page.setContent(
      '<div id="storybook-root"><main data-able-kit style="background:white">' + html + '</main></div>',
    );
    await page.addScriptTag({ path: fileURLToPath(new URL('probes.js', import.meta.url)) });
    return await check(page);
  } finally {
    await page.close();
  }
}

test('only pinned dials override the requested kit, and the rendered kit must match', async () => {
  const { previewStatus } = await import('./browser.mjs');
  await fixture('', async (page) => {
    const requested = { language: 'friendly', purpose: 'product', scheme: 'dark' };
    await page.evaluate(() => {
      window.__STORYBOOK_PREVIEW__ = { currentRender: { story: { storyGlobals: { purpose: 'machine' } } } };
      Object.assign(document.querySelector('main').dataset, {
        ableLanguage: 'friendly',
        ablePurpose: 'machine',
        ableScheme: 'dark',
      });
    });
    const read = () => page.evaluate(previewStatus, requested);
    assert.deepEqual((await read()).kit, { ...requested, purpose: 'machine' });
    await page.evaluate(() => (document.querySelector('main').dataset.ableScheme = 'light'));
    await assert.rejects(read(), /unexpected preview kit scheme/);
    await page.evaluate(() => document.querySelector('main').remove());
    await assert.rejects(read(), /unexpected preview kit/);
  });
});

test('containers and dividers do not supply an edge for nested controls or selected rows', async () => {
  await fixture(
    `<div role="grid" tabindex="0" class="able-DataGrid-table">
    <div role="columnheader" tabindex="-1" aria-sort="none"><input type="checkbox"></div></div>
    <div role="group" class="able-CommandPalette-preview" tabindex="0"><button>Open</button></div>
    <nav tabindex="0" class="able-Sidebar"><a class="able-SidebarItem" href="#">Home</a>
      <a class="able-SidebarItem" aria-current="page" href="#">Reports</a></nav>
    <div role="grid" class="able-List" tabindex="0">
      <div role="row" tabindex="-1" class="able-ListItem" style="border-top:1px solid #eee">A</div>
      <div role="row" tabindex="-1" class="able-ListItem" aria-selected="true">B</div>
    </div>`,
    async (page) => {
      const b = await page.evaluate(() => probes.inspect().boundaries);
      assert.deepEqual(
        b.map((v) => v.id),
        ['input', 'button', 'able-SidebarItem', 'able-ListItem'],
      );
      assert.ok(b[0].essential && b[2].requiresEdge && !b[2].heavier && b[3].run.problems.length);
      await page.evaluate(() => (document.querySelector('[aria-current]').style.fontWeight = '700'));
      assert.ok(await page.evaluate(() => probes.inspect().boundaries[2].heavier));
    },
    { contrast: 'more' },
  );
});

test('date evidence needs every segment exposed, populated and legible', async () => {
  await fixture(
    `<div class="able-Field"><div class="able-Field-label">Date</div>
    <div class="able-Field-control">${[3, 15].map((n) => '<span class="able-DateSegment" role="spinbutton" aria-readonly="true" aria-valuenow="' + n + '">' + n + '</span>').join('/')}</div></div>`,
    async (page) => {
      const ink = () => page.evaluate(() => probes.inspect().boundaries[0].readonlyInk);
      assert.equal(await ink(), 21);
      await page.evaluate(() => (document.querySelector('span').style.color = 'white'));
      assert.equal(await ink(), 1);
      await page.evaluate(() => document.querySelector('span').removeAttribute('aria-valuenow'));
      assert.equal(await ink(), 0);
    },
  );
});

test('only series glyphs use the graphical minimum, and weak marks still fail', async () => {
  await fixture(
    `<div class="able-ChartGrid-key" style="color:#888"><span aria-hidden="true">■</span>
    <span aria-hidden="true">Sales</span><span aria-hidden="true" style="color:#eee">■</span></div>
    <span>■</span>`,
    async (page) => {
      const text = await page.evaluate(() => probes.inspect().text);
      assert.deepEqual(
        text.map((t) => t.min),
        [3, 4.5, 3, 4.5],
      );
      assert.deepEqual(
        text.map((t) => t.ratio < t.min),
        [false, true, true, false],
      );
    },
  );
});

test('a separator with a centre button can still be visible, a full cover fails', async () => {
  await fixture(
    `<div tabindex="0" role="separator" style="width:30px;height:180px;outline:2px solid"></div>
    <button style="position:absolute;left:8px;top:80px;height:36px;width:30px"></button>`,
    async (page) => {
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => probes.focus(true).obscured), false);
      await page.evaluate(() =>
        Object.assign(document.querySelector('button').style, { top: '8px', height: '180px' }),
      );
      assert.equal(await page.evaluate(() => probes.focus(true).obscured), true);
    },
  );
});

test('parent zoom scales a generated fill and a partial decoration equally', async () => {
  for (const [rule, ratio] of [
    ['', 21],
    ['button::after{right:50%}', 1],
  ]) {
    const data = await inspect(
      'main{zoom:3}button{forced-color-adjust:none;color:ButtonFace;background:ButtonFace}button::after{background:ButtonText}' +
        rule,
      true,
    );
    assert.equal(data.boundaries[0].fill, ratio);
  }
});

test('a date field and each input have independent target rectangles', async () => {
  await fixture(
    `<style>
    main{--able-hit-target:48px}
    .able-Field-control{width:160px;height:47px}
    .able-DateSegment,input{display:inline-block;width:24px;height:24px;border:none;padding:0}
  </style>
  <div class="able-Field-control able-DatePicker-control">
    <span class="able-DateSegment" role="spinbutton" tabindex="0">12</span>
    <input class="able-DateTextInput-input" value="Today">
  </div>
  <div aria-hidden="true" style="clip-path:inset(50%)"><input type="date" tabindex="-1"></div>`,
    async (page) => {
      const read = () =>
        page.evaluate(() => probes.inspect().targets.map((t) => [t.datePart, t.aa, t.kitOK]));
      assert.deepEqual(await read(), [
        [false, true, false],
        [true, true, false],
        [true, true, false],
      ]);
      await page.evaluate(() => {
        document.querySelector('.able-Field-control').style.height = '48px';
        document.querySelector('.able-DateSegment').style.width = '23px';
        document.querySelector('input').style.height = '23px';
        document.querySelector('[aria-hidden]').style.clipPath = 'none';
      });
      assert.deepEqual(await read(), [
        [false, true, true],
        [true, false, false],
        [true, false, false],
        [false, true, false],
      ]);
    },
  );
});

test('only physically clipped status copy is excluded from collision and backing checks', async () => {
  await fixture(
    `<style>span{position:absolute;inset:20px auto auto 20px}
    [role=status]{clip-path:inset(50%)}</style>
    <span>Price</span><span role="status">Updated</span>`,
    async (page) => {
      const read = () => page.evaluate(() => probes.layout().overlap);
      assert.deepEqual(await read(), []);
      await page.evaluate(() => (document.querySelector('[role=status]').style.clipPath = 'none'));
      assert.ok((await read()).length);
    },
  );
  const html = '<span>Save</span><span class="able-visually-hidden">Sent</span>';
  const css = '.able-visually-hidden{position:absolute;left:150px}';
  assert.equal((await inspect(css, false, html)).boundaries[0].fill, 1);
  assert.equal(
    (await inspect(css + '.able-visually-hidden{clip-path:inset(50%)}', false, html)).boundaries[0].fill,
    21,
  );
});

test('a tooltip series glyph uses 3 but its numeric reading still uses 4.5', async () => {
  await fixture(
    `<div class="able-Chart-chip"><span aria-hidden="true">■</span><span>10</span></div>`,
    async (page) =>
      assert.deepEqual(await page.evaluate(() => probes.inspect().text.map((t) => t.min)), [3, 4.5]),
  );
});

test('date spacing checks neighbouring circles and the actual edge of a larger target', async () => {
  await fixture(`<style>
    main { --able-hit-target:48px }
    .able-Field-control { display:flex; gap:3px; height:48px }
    .able-DateSegment { width:21px; height:24px }
    button { width:48px; height:24px }
  </style>
  <div class="able-Field-control able-DateInput">
    <span class="able-DateSegment" role="spinbutton">03</span>
    <span class="able-DateSegment" role="spinbutton">12</span>
    <button>Pick</button>
  </div>`, async page => {
    const read = () => page.evaluate(() => probes.inspect().targets.filter(t => t.datePart).map(t => t.spaced));
    assert.deepEqual(await read(), [true, true]);
    await page.evaluate(() => document.querySelector('button').style.marginLeft = '-2px');
    assert.deepEqual(await read(), [true, false]);
    await page.evaluate(() => document.querySelector('.able-Field-control').style.gap = '2px');
    assert.deepEqual(await read(), [false, false]);
  });
});

test('React Aria reading rows keep focus while action-only, link and selectable rows count', async () => {
  const { createRequire } = await import('node:module');
  const fromDesign = createRequire(new URL('../../packages/design/package.json', import.meta.url));
  const { createElement: h } = fromDesign('react');
  const { renderToStaticMarkup } = fromDesign('react-dom/server');
  const { GridList, GridListItem } = fromDesign('react-aria-components');
  const render = (name, list, item) => renderToStaticMarkup(
    h(GridList, { 'aria-label': 'Records', ...list },
      h(GridListItem, { id: name, textValue: name, ...item }, name)),
    { identifierPrefix: name },
  );
  const rows = [
    render('Reading'),
    render('Action', {}, { onAction() {} }),
    render('Delegated', { onAction() {} }),
    render('Selectable', { selectionMode: 'single' }),
    render('Link', {}, { href: '#details' }),
  ];
  await fixture('<style>[role=row]{height:18px;outline:2px solid black}</style>' + rows.join(''), async page => {
    const result = await page.evaluate(() => {
      document.querySelector('[role=row]').focus();
      const data = probes.inspect();
      return {
        names: data.targets.filter(t => t.id === 'row').map(t => [t.name,t.aa]),
        focus: probes.focus(true)?.name,
      };
    });
    assert.equal(result.focus, 'Reading');
    assert.deepEqual(result.names, ['Action','Delegated','Selectable','Link'].map(name => [name,false]));
  });
});

test('a child action is measured independently and ambiguous rows stay in scope', async () => {
  const item = 'role="listitem" data-rac data-collection="items" data-key="one" tabindex="-1"';
  await fixture(`<div ${item}>Read<button>Details</button></div>
    <div ${item} aria-expanded="false">Open</div>
    <div ${item} aria-selected="false">Select</div>
    <div ${item} data-href="#next">Next</div>
    <div ${item} id="action">Edit</div>
    <div role="row" tabindex="0">Unknown</div>`, async page => {
    const targets = await page.evaluate(() => {
      document.getElementById('action').onclick = () => {};
      return probes.inspect().targets.map(t => t.name);
    });
    assert.deepEqual(targets, ['Details','Open','Select','Next','Edit','Unknown']);
  });
});

test('grouped toggle labels identify unselected buttons, never the selected state or a radio box', async () => {
  await fixture(`<style>button { color:black; background:white; border:none }</style>
    <div role="radiogroup">
      <button class="able-Button able-ToggleButton" role="radio" aria-checked="false">Day</button>
      <button class="able-Button able-ToggleButton" role="radio" aria-checked="true">Week</button>
    </div><button class="able-Radio-box" role="radio" aria-checked="false">Month</button>`, async page => {
    const [off, on, radio] = await page.evaluate(() => probes.inspect().boundaries);
    assert.ok(!off.essential && off.ink >= 4.5);
    assert.ok(on.essential && on.requiresEdge && on.fill === 1 && !on.border);
    assert.ok(radio.essential);
  });
});

test('Tab waits for a deferred scroll and still detects permanent coverage', async () => {
  await fixture(`<style>
    button { position:absolute; top:0; width:80px; height:32px; outline:2px solid black }
    #cover { position:fixed; inset:0 0 auto; height:50px; background:white }
  </style>
  <button id="late">First</button><button>Second</button><div id="cover"></div>`, async page => {
    await page.evaluate(() => {
      const late = document.getElementById('late');
      late.onfocus = () => requestAnimationFrame(() => requestAnimationFrame(() => { late.style.top = '80px'; }));
    });
    await page.keyboard.press('Tab');
    assert.equal((await page.evaluate(() => probes.tabFocus(true))).obscured, false);
    await page.keyboard.press('Tab');
    assert.equal((await page.evaluate(() => probes.tabFocus(false))).obscured, true);
  });
});

test('an asymmetric HelpTip hit area may touch but never cover a neighbouring target', async () => {
  await fixture(`<style>
    button { position:absolute; left:60px; padding:0; border:none; width:48px; height:48px }
    .able-HelpTip { top:60px; width:16px; height:16px; --able-hit-target:48px }
    .able-HelpTip::before { content:""; position:absolute; top:-10px; left:-16px; width:48px; height:39px }
    #next { top:89px }
  </style><button class="able-HelpTip">?</button><button id="next">Next</button>`, async page => {
    const read = () => page.evaluate(() => probes.inspect().targets[0]);
    const tip = await read();
    assert.deepEqual([tip.w,tip.h,tip.overlap], [48,39,undefined]);
    await page.evaluate(() => { document.getElementById('next').style.top = '88px'; });
    assert.equal((await read()).overlap, 'button');
  });
});

test('a tip may own a subgrid column but cannot obscure the title or lose its hit area', async () => {
  await fixture(`<style>
    section { display:grid; grid-template-columns:60px 48px 30px 48px }
    button { padding:0; border:none; height:48px; grid-row:1 }
    #row { display:grid; grid-template-columns:subgrid; grid-column:1/-1 }
    span { grid-column:1 }
    b { grid-column:4 }
    .able-HelpTip { grid-column:2; position:relative }
  </style><section><button id="row"><span>Mail</span><b>On</b></button>
    <button class="able-HelpTip">?</button></section>`, async page => {
    const clash = () => page.evaluate(() => probes.inspect().targets.find(t=>t.id==='able-HelpTip').overlap);
    assert.equal(await clash(), undefined);
    await page.locator('span').evaluate(n=>n.style.width='61px');
    assert.equal(await clash(), 'button');
    await page.locator('span').evaluate(n=>n.style.width='60px');
    await page.locator('#row').evaluate(n=>n.style.zIndex='2');
    assert.equal(await clash(), 'button');
  });
});

test('a masked texture can fail both text and control edges through a wash, never through a card', async () => {
  const page = await browser.newPage();
  try {
    await page.setContent(`<style>
      main, article { background: white; position: relative; isolation: isolate }
      main::before, .able-Texture { content: ""; position: absolute; inset: 0; z-index: -1;
        background: var(--able-color-texture-ink); mask-image: radial-gradient(black,transparent);
        pointer-events: none }
      main { --able-color-texture-ink: light-dark(rgb(0 0 0 / 8%),white); color-scheme: light }
      section { background: rgb(0 0 0 / 1%) }
      button { background: transparent; color: #747474; border: 2px solid #919191 }
    </style>
    <main data-able-kit data-able-paint data-able-texture="dots">
      <section><button>Page</button></section>
      <article><button>Card</button></article>
      <article><i class="able-Texture" aria-hidden="true"></i><button>Band</button></article>
      <article><div class="able-Hero-backdrop"><i class="able-Texture" aria-hidden="true"></i></div><button>Hero</button></article>
    </main>`);
    await page.addScriptTag({ path: fileURLToPath(new URL('probes.js', import.meta.url)) });
    const result = await page.evaluate(() => probes.inspect());
    assert.deepEqual(result.text.map(t => t.ratio >= 4.5), [false, true, false, false]);
    assert.deepEqual(result.boundaries.map(b => b.border >= 3), [false, true, false, false]);
    assert.ok(result.text[0].ratio < result.text[2].ratio);
    assert.deepEqual(await page.evaluate(() => probes.textures()), { count: 3, issues: [] });
    await page.locator('i').first().evaluate(el => el.removeAttribute('aria-hidden'));
    await page.addStyleTag({ content: 'main::before { transition: opacity 1s } article > i.able-Texture {pointer-events:auto}' });
    assert.deepEqual((await page.evaluate(() => probes.textures())).issues,
      ['motion page', 'aria-hidden', 'pointer element']);
    for (const mode of ['contrast', 'forced', 'print', 'transparency']) {
      assert.deepEqual((await page.evaluate(mode => probes.textures(mode), mode)).issues,
        [mode + ' page', mode + ' element', mode + ' element']);
    }
  } finally { await page.close(); }
});

test('one 1px line through a label fails even when the remaining strokes pass', async () => {
  const { measureLabels, failsLabel } = await import('./label-pixels.mjs');
  const page = await browser.newPage({ viewport: { width: 180, height: 90 } });
  try {
    await page.setContent(`<style>
      body { margin:0; background:white; color:#747474; font:bold 36px/48px sans-serif }
      .grid { background-image: repeating-linear-gradient(transparent 0 24px, #0002 24px 25px, transparent 25px 48px) }
    </style><div data-test="rest"><span data-ink>Save</span></div>`);
    const [flat] = await measureLabels(page, false);
    assert.equal(failsLabel(flat), false);
    await page.evaluate(() => document.body.classList.add('grid'));
    const [line] = await measureLabels(page, false);
    assert.ok(line.samples > 0);
    assert.deepEqual(line.background, [221, 221, 221]);
    assert.equal(failsLabel(line), true);
  } finally { await page.close(); }
});

test('a sparse pattern can miss every stroke, so the gate keeps the worse pass per label', async () => {
  const { measureLabels, failsLabel } = await import('./label-pixels.mjs');
  const page = await browser.newPage({ viewport: { width: 180, height: 96 } });
  try {
    await page.setContent(`<style>
      body { margin:0; font:bold 24px/48px sans-serif }
      div { position:relative; isolation:isolate; background:white; color:#747474 }
      div + div { background:#797979; color:white }
      div::before { content:""; position:absolute; inset:0; z-index:-1; background:rgb(0 0 0 / 8%);
        mask-image:radial-gradient(circle at 160px 24px, black 2px, transparent 2px) }
    </style>
    <div data-able-paint data-able-texture="dots" data-test="rest"><span data-ink>Save</span></div>
    <div data-able-paint data-able-texture="dots" data-test="rest"><span data-ink>Save</span></div>`);
    const [dark, light] = await measureLabels(page, true);
    assert.ok(dark.drawnRatio > 4.5 && dark.openRatio < 4.5);
    assert.ok(light.drawnRatio < 4.5 && light.openRatio > 4.5);
    assert.equal(dark.pass, 'open');
    assert.equal(light.pass, 'drawn');
    assert.ok(failsLabel(dark) && failsLabel(light));
    const [restored] = await measureLabels(page, false);
    assert.equal(restored.ratio, dark.drawnRatio);
  } finally { await page.close(); }
});

test('ink identical to its backing is unmeasurable and fails closed', async () => {
  const { measureLabels, failsLabel } = await import('./label-pixels.mjs');
  const page = await browser.newPage({ viewport: { width: 180, height: 90 } });
  try {
    await page.setContent('<div data-test="rest" style="color:white;background:white"><span data-ink>Save</span></div>');
    const [row] = await measureLabels(page, false);
    assert.equal(row.samples, 0);
    assert.equal(row.ratio, 1);
    assert.equal(failsLabel(row), true);
  } finally { await page.close(); }
});
