import { expect, test, type Page } from '@playwright/test';
import { initial } from '../src/plant';
import { findDoor } from '../src/assistant';
import AxeBuilder from '@axe-core/playwright';

test('door lookup requires an active pickup even when called directly', async () => {
  const context = { changes: [], signal: new AbortController().signal };
  for (const access of [1, 4]) await expect(findDoor(access).run!({}, context)).rejects.toThrow('pickup code');
  for (const access of [2, 3]) await expect(findDoor(access).run!({}, context)).resolves.toBe('B12');
});

async function tab(page: Page, name: string | RegExp, role: 'button' | 'textbox' | 'searchbox' | 'spinbutton' = 'button') {
  const target = page.getByRole(role, { name, exact: typeof name === 'string' });
  await expect(target).toBeEnabled();
  for (let i = 0; i < 40; i++) {
    if (await target.evaluate(el => el === document.activeElement)) {
      await expect(target).toBeInViewport();
      return;
    }
    await page.keyboard.press('Tab');
  }
  throw Error('Cannot tab to ' + name);
}
async function press(page: Page, name: string | RegExp) {
  await tab(page, name);
  await page.keyboard.press('Enter');
}
async function scan(page: Page, name: string) {
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  if (name === 'overview' || name === 'welcome') {
    const sizes = await page.evaluate(() => {
      const px = (selector: string) => getComputedStyle(document.querySelector(selector)!).fontSize;
      return {
        root: px('html'), body: px('.shell'), title: px('h1'),
        value: px(document.querySelector('.able-Readout') ? '.able-Readout-line bdi' : '.primary'),
        header: document.querySelector('header')!.getBoundingClientRect().height,
      };
    });
    expect(sizes.root).toBe('16px');
    if (name === 'overview') expect(sizes.header).toBe(48);
    console.log(name, sizes);
  }
  // A label still fading in (TextMorph, a toast) reads as low contrast.
  // Let finite animations settle; spinners and other endless ones keep going.
  await page.waitForFunction(() => document.getAnimations().every(a =>
    a.playState !== 'running' || !Number.isFinite(a.effect?.getComputedTiming().endTime ?? Infinity)));
  const result = await new AxeBuilder({ page }).withTags([
    'wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa',
  ]).analyze();
  expect.soft(result.violations.flatMap(v => v.nodes.map(n => [v.id, n.html, n.failureSummary])), name).toEqual([]);
  const kiosk = page.url().includes('/kiosk');
  for (const [width,height] of [[1280,800],[1024,768],...(kiosk ? [[800,1280]] : []),[320,720]]) {
    await page.setViewportSize({ width: width!, height: height! });
    await page.evaluate(() => document.querySelector('main')?.scrollTo(0,0));
    expect.soft(await page.evaluate(() => [...document.querySelectorAll('html,main,.shell')].filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.tagName)), name + ' at ' + width).toEqual([]);
    if ((name === 'overview' || name === 'unit') && width! >= 1024) {
      const main = page.getByRole('main');
      expect.soft(await main.evaluate(el => el.scrollHeight - el.clientHeight), name + ' fits at ' + width).toBeLessThanOrEqual(1);
    }
    await page.screenshot({ path: test.info().outputPath(name + '-' + width + '.png') });
  }
  await page.setViewportSize({ width: 1280, height: 800 });
}
for (const scheme of ['light','dark']) {
  test('trend stays aligned through the high limit ' + scheme, async ({ page }) => {
    const start = new Date('2026-01-01T08:17:00Z');
    await page.clock.install({ time: start });
    await page.clock.pauseAt(new Date(start.getTime() + 60000));
    await page.addInitScript(plant => sessionStorage.setItem('line4', JSON.stringify(plant)),
      { ...initial(), target: 65 });
    await page.goto('/?scheme=' + scheme);
    const graph = page.locator('.able-TrendChart-graph');
    const endpoint = page.locator('.able-TrendChart-endpoint');
    await expect(endpoint).toHaveText('72');
    await page.evaluate(() => document.fonts.ready.then(() => true));
    const width = await graph.evaluate(el => el.clientWidth);
    expect(width).toBeGreaterThan(0);
    for (let temperature = 71; temperature >= 65; temperature--) {
      await page.clock.runFor(1000);
      await expect(endpoint).toHaveText(String(temperature));
      expect(await graph.evaluate(el => el.clientWidth)).toBe(width);
      if (temperature === 68) {
        await expect(page.locator('.able-TrendChart-limits span').filter({ hasText: /^68$/ })).toBeHidden();
        await page.screenshot({ path: test.info().outputPath('limit-1280.png') });
      }
    }
  });

  test('respond to a high-priority alarm ' + scheme, async ({ page }) => {
    await page.goto('/?scheme=' + scheme);
    await expect(page.getByRole('alert')).toContainText('High');
    await scan(page, 'overview');
    await press(page, /^Samples/);
    await expect(page.getByRole('table')).toBeVisible();
    await scan(page, 'samples');
    await press(page, /^Samples/);
    await press(page, 'Go to blending unit');
    await scan(page, 'unit');
    await press(page, /^Acknowledge TIC/);
    await expect(page.getByRole('button', { name: /^Acknowledged TIC/ })).toBeDisabled();
    await scan(page, 'acknowledged');
    await press(page, 'Adjust outlet setpoint');
    await scan(page, 'device');
    await tab(page, /Outlet setpoint/, 'spinbutton');
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type('65');
    await press(page, 'Confirm');
    await scan(page, 'review');
    await press(page, 'Arm Apply 65 °C');
    await press(page, 'Apply 65 °C');
    await expect(page.getByText(/Within limits/)).toBeVisible({ timeout: 10000 });
    await scan(page, 'recovery');
    await press(page, 'Overview');
    await scan(page, 'normal');
    await press(page, 'Support');
    await press(page, 'Alarm history');
    await expect(page.getByText(/alarm cleared/)).toBeVisible();
    await scan(page, 'alarms');
    await press(page, 'Event log');
    await scan(page, 'events');
    await tab(page, /Filter by time/, 'searchbox');
    await page.keyboard.type('Unmatched');
    await scan(page, 'no-results');
  });

  test('run a changeover procedure ' + scheme, async ({ page }) => {
    await page.goto('/?scheme=' + scheme);
    await press(page, 'Support');
    await scan(page, 'changeover');
    await press(page, 'Arm End batch');
    await press(page, 'End batch');
    await scan(page, 'cooling');
    await expect(page.getByRole('button', { name: 'Verify 65 °C' })).toBeEnabled({ timeout: 10000 });
    await press(page, 'Verify 65 °C');
    await scan(page, 'rinse');
    await press(page, 'Arm Start rinse');
    await press(page, 'Start rinse');
    await expect(page.getByRole('heading', { name: 'Changeover complete' })).toBeVisible();
    await scan(page, 'complete');
    await press(page, 'Simulation');
    await scan(page, 'simulation');
    await press(page, 'Fail sensor');
    await press(page, 'Device');
    await scan(page, 'bad');
    await press(page, 'Support');
    await press(page, 'Simulation');
    await press(page, 'Restore signal');
    await press(page, 'Disconnect');
    await expect(page.getByText(/Last data/)).toBeVisible();
    await press(page, 'Overview');
    await scan(page, 'offline');
    await press(page, 'Reconnect');
  });

  test('collect a parcel ' + scheme, async ({ page }) => {
    await page.clock.install();
    await page.goto('/kiosk?scheme=' + scheme);
    await scan(page, 'welcome');
    await press(page, 'Start pickup');
    await scan(page, 'code');
    await press(page, '0');
    await press(page, '0');
    await expect(page.getByRole('textbox')).toHaveValue('00');
    await press(page, 'Clear');
    await tab(page, 'Pickup code', 'textbox');
    await page.keyboard.type('481205');
    await press(page, 'Continue');
    await expect(page.getByRole('alert')).toContainText('Code not found');
    await scan(page, 'mistake');
    await press(page, 'Backspace');
    await press(page, '6');
    await page.clock.fastForward(91000);
    await expect(page.getByRole('dialog')).toBeVisible();
    await scan(page, 'timeout');
    await press(page, 'Extend time');
    await page.clock.fastForward(31000);
    await expect(page.getByRole('textbox')).toHaveValue('481206');
    await press(page, 'Continue');
    await scan(page, 'locker');
    await press(page, 'Arm Open B12');
    await press(page, 'Open B12');
    await scan(page, 'collect');
    await press(page, 'Door did not open');
    await scan(page, 'retry');
    await press(page, 'Arm Open B12');
    await scan(page, 'armed');
    await press(page, 'Open B12');
    await press(page, 'I closed the door');
    await scan(page, 'receipt');
    await press(page, 'Finish');
    await press(page, 'Help');
    await scan(page, 'desk');
    await press(page, 'Call attendant');
    await expect(page.getByRole('status')).toContainText('Attendant notified');
    await scan(page, 'help');
  });
}

for (const scheme of ['light','dark']) test('supervisor shelf, mode interlock and handover ' + scheme, async ({ page }) => {
  await page.goto('/support/simulation?scheme=' + scheme);
  await press(page, 'Use supervisor role');
  await press(page, 'Unit');
  await press(page, /^Shelve 10 min/);
  await tab(page, 'Reason for shelving', 'textbox');
  await page.keyboard.type('Checking transmitter');
  await scan(page, 'shelve');
  await press(page, 'Save reason');
  await expect(page.getByText(/Reason · Checking transmitter/)).toBeVisible();
  await scan(page, 'shelved');
  await press(page, /^Unshelve TIC/);
  await press(page, 'Device');
  await press(page, 'Arm Switch to manual');
  await press(page, 'Switch to manual');
  await expect(page.getByRole('spinbutton')).toBeDisabled();
  await scan(page, 'manual');
  await press(page, 'Arm Switch to auto');
  await press(page, 'Switch to auto');
  await press(page, 'Support');
  await tab(page, /Shift handover/i, 'textbox');
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('Inspect B-12 at shift start.');
  await scan(page, 'handover');
  await press(page, 'Save note');
  await page.reload();
  await expect(page.getByRole('textbox')).toHaveValue('Inspect B-12 at shift start.');
});

for (const scheme of ['light','dark']) test('idle expiry clears the pickup code and locks deep links ' + scheme, async ({ page }) => {
  await page.clock.install();
  await page.goto('/kiosk/code?scheme=' + scheme);
  await press(page, '4');
  await page.clock.fastForward(91000);
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.clock.fastForward(31000);
  await expect(page.getByRole('heading', { name: 'Collect a parcel' })).toBeVisible();
  await scan(page, 'expired');
  await press(page, 'Start pickup');
  await expect(page.getByRole('textbox')).toHaveValue('');
  await page.goto('/kiosk/locker');
  await expect(page.getByRole('textbox')).toHaveValue('');
});

test('touch pickup, cancellation and restricted screen reflow', async ({ browser }) => {
  const page = await browser.newPage({ hasTouch: true, viewport: { width: 320, height: 720 }, reducedMotion: 'reduce', forcedColors: 'active' });
  await page.goto('http://127.0.0.1:4397/kiosk');
  const tap = (name: string) => page.getByRole('button', { name, exact: true }).tap();
  await tap('Start pickup');
  for (const digit of '481206') await tap(digit);
  await tap('Continue');
  await tap('Back');
  await expect(page.getByRole('textbox')).toHaveValue('481206');
  await tap('Cancel');
  await tap('Start pickup');
  await expect(page.getByRole('textbox')).toHaveValue('');
  for (const route of ['/kiosk/code', '/', '/unit', '/device', '/support']) {
    await page.goto('http://127.0.0.1:4397' + route);
    await page.addStyleTag({ content: '* { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important } p {margin-bottom: 2em !important}' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect.soft(await page.evaluate(() => document.querySelector('main')!.scrollWidth), route).toBeLessThanOrEqual(321);
    await page.screenshot({ path: test.info().outputPath((route.slice(1).replace('/','-') || 'overview') + '-forced.png') });
  }
  await page.context().close();
});

for (const scheme of ['light', 'dark']) {
  test('Assist explains the alarm without moving the operator ' + scheme, async ({ page }) => {
    await page.goto('/?scheme=' + scheme);
    await press(page, 'Assist');
    await press(page, 'Why is TIC-204 hot?');
    await expect(page.getByText(/Assist can explain readings only/)).toBeVisible();
    await expect(page.locator('[data-agent-evidence]')).toBeAttached();
    await expect(page.getByRole('button', { name: 'Review on screen' })).toHaveCount(0);
    await scan(page, 'explanation');
    await press(page, 'Support');
    await press(page, 'Event log');
    const cited = page.locator('.log [data-agent-target][data-agent-evidence]');
    await expect(cited).toHaveCount(2);
    await expect(cited).toContainText(['High temperature raised', 'Heating target set']);
  });

  test('Assist reviews barrel demand before arming and applying ' + scheme, async ({ page }) => {
    await normalShift(page, scheme);
    await press(page, 'Assist');
    await press(page, 'Why is zone 3 running hot?');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Plant overview');
    const draft = page.getByRole('radio', { name: '205 °C' });
    await expect(draft).toBeChecked();
    await scan(page, 'barrel');
    await draft.focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.able-ChartOverlay-line')).toContainText('210 °C');
    await scan(page, 'alternate');
    await page.keyboard.press('ArrowLeft');
    await press(page, 'Review 205 °C on screen');
    await expect(page.getByRole('heading', { name: 'Review setpoint' })).toBeFocused();
    await scan(page, 'assisted-review');
    await press(page, 'Arm Apply 205 °C');
    expect(await page.evaluate(() => JSON.parse(sessionStorage.line4).barrel)).toBeUndefined();
    await press(page, 'Apply 205 °C');
    await expect(page.getByText('Barrel zone 3 changed to 205 °C')).toBeVisible();
    await expect(page.getByText(/Zone 3 is at 205/)).toBeVisible();
    await scan(page, 'operator-applied');
  });

  test('Help locates only the authenticated door ' + scheme, async ({ page }) => {
    await page.goto('/kiosk/code?scheme=' + scheme);
    await press(page, 'Help');
    await expect(page.getByRole('button', { name: 'Which door is mine?' })).toHaveCount(0);
    await press(page, 'Back');
    await tab(page, 'Pickup code', 'textbox');
    await page.keyboard.type('481206');
    await press(page, 'Continue');
    await press(page, 'Help');
    await expect(page.getByRole('button', { name: "My code doesn't work" })).toHaveCount(0);
    await press(page, 'Which door is mine?');
    await expect(page.locator('[data-agent-target="bank/B12"]')).toHaveText('B12');
    await expect(page.getByRole('button', { name: /Open B12/ })).toHaveCount(0);
    await scan(page, 'locker-help');
  });
}

async function normalShift(page: Page, scheme = 'dark') {
  await page.addInitScript(plant => sessionStorage.setItem('line4', JSON.stringify(plant)),
    { ...initial(), alarm: null, target: 68, temp: 68, supervisor: true });
  await page.goto('/?scheme=' + scheme);
}

for (const condition of ['Disconnect', 'Fail sensor', 'Switch to manual']) {
  test('Assist invalidates a proposal on ' + condition, async ({ page }) => {
    await normalShift(page);
    await press(page, 'Assist');
    await press(page, 'Why is zone 3 running hot?');
    await press(page, 'Review 205 °C on screen');
    await press(page, 'Arm Apply 205 °C');
    const apply = page.getByRole('button', { name: 'Apply 205 °C', exact: true });
    await expect(apply).toBeEnabled();
    if (condition === 'Switch to manual') {
      await press(page, 'Arm Switch to manual');
    } else {
      await press(page, 'Support');
      await press(page, 'Simulation');
    }
    await press(page, condition);
    if (condition === 'Switch to manual') {
      await expect(apply).toBeDisabled();
      await expect(page.getByRole('button', { name: 'Arm Apply 205 °C' })).toBeDisabled();
      await expect(page.getByText(/Zone 3 is in manual/).first()).toBeVisible();
    }
    await expect(page.getByRole('button', { name: /Review.*on screen/ })).toHaveCount(0);
    await expect(page.getByText(/Controller offline|Signal lost|Zone 3 is in manual/).first()).toBeVisible();
    await scan(page, 'invalidated');
    if (condition === 'Disconnect') await press(page, 'Reconnect');
    if (condition === 'Fail sensor') await press(page, 'Restore signal');
    await expect(page.getByRole('button', { name: /Review.*on screen/ })).toHaveCount(0);
    expect(await page.evaluate(() => JSON.parse(sessionStorage.line4).barrel)).toBeUndefined();
  });
}

test('TIC-204 proposal uses the Device guard after recovery', async ({ page }) => {
  await normalShift(page);
  await press(page, 'Assist');
  await press(page, 'Why is TIC-204 hot?');
  await press(page, 'Review on screen');
  await expect(page.getByRole('heading', { name: 'Review setpoint' })).toBeFocused();
  await press(page, 'Arm Apply 66 °C');
  await press(page, 'Apply 66 °C');
  await expect(page.getByText('Outlet setpoint changed to 66 °C')).toBeVisible();
});

test('TIC-204 rechecks the live value during review, before the alarm', async ({ page }) => {
  const start = new Date('2026-01-01T08:17:00Z');
  await page.clock.install({ time: start });
  await page.clock.pauseAt(new Date(start.getTime() + 60000));
  await page.addInitScript(plant => sessionStorage.setItem('line4', JSON.stringify(plant)),
    { ...initial(), alarm: null, temp: 67 });
  await page.goto('/');
  await press(page, 'Assist');
  await press(page, 'Why is TIC-204 hot?');
  await page.clock.runFor(500);
  await press(page, 'Review on screen');
  await expect(page.getByText('72 °C → 66 °C', { exact: true })).toBeVisible();
  await press(page, 'Arm Apply 66 °C');
  await page.clock.runFor(1000);
  await expect(page.getByRole('button', { name: /Review.*on screen/ })).toHaveCount(0);
  await expect(page.getByText(/Out of date.*Close this review/)).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(sessionStorage.line4).target)).toBe(72);
});
