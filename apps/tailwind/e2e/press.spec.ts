import { expect, test, type Page } from '@playwright/test';

test.use({ deviceScaleFactor: 2, contextOptions: { reducedMotion: 'no-preference' } });

/** The layer that draws each control's body, and what to hold. */
const controls = [
  { name: 'Button', hold: 'text=Save draft', layer: '.able-Button:not(.able-ToggleButton)', pseudo: '::after', inset: 1 },
  { name: 'ToggleButton, on', hold: 'text=Pinned', layer: '.able-ToggleButton', pseudo: '::after', inset: 1 },
  { name: 'Segment', hold: 'text=Day', layer: '.able-Segment-indicator', pseudo: '::before', inset: 1 },
  { name: 'card', hold: 'text=Audit log', layer: '.able-Checkbox:has([value="audit"])', pseudo: '::before', inset: 1 },
  { name: 'card, selected', hold: 'text=Single sign-on', layer: '.able-Checkbox:has([value="sso"])', pseudo: '::before', inset: 1 },
];

/** Border width and clip distance on every frame of a press and its release. */
async function frames(page: Page, { hold, layer, pseudo }: (typeof controls)[number]) {
  // A card's own hit area covers its label, so go to the place, not the element.
  await page.locator(hold).first().hover({ force: true });
  await page.evaluate(({ layer, pseudo }) => {
    const element = document.querySelector(layer)!;
    const log: Array<[number, number]> = [];
    const sample = () => {
      const style = getComputedStyle(element, pseudo);
      log.push([parseFloat(style.borderTopWidth), parseFloat(style.clipPath.replace('inset(', ''))]);
      frame = requestAnimationFrame(sample);
    };
    // The first sample is taken now, at rest.
    let frame = 0;
    sample();
    Object.assign(window, { stop: () => { cancelAnimationFrame(frame); return log; } });
  }, { layer, pseudo });
  await page.waitForTimeout(80);
  await page.mouse.down();
  await page.waitForTimeout(400);
  const held = await page.evaluate(({ layer, pseudo }) => {
    const style = getComputedStyle(document.querySelector(layer)!, pseudo);
    return { border: parseFloat(style.borderTopWidth), clip: parseFloat(style.clipPath.replace('inset(', '')) };
  }, { layer, pseudo });
  await page.mouse.up();
  await page.waitForTimeout(400);
  const log = await page.evaluate(() => (window as unknown as { stop(): Array<[number, number]> }).stop());
  return { held, log };
}

for (const query of ['', '?pop']) {
  for (const control of controls) {
    test(`${control.name} keeps its edge at full weight through a press${query && ', raised'}`, async ({ page }) => {
      await page.goto(`/press.html${query}`);
      const { held, log } = await frames(page, control);
      const rest = log[0]![0];
      expect(log[0]![1]).toBe(-8);
      expect(held.clip).toBeCloseTo(control.inset, 2);
      expect(held.border).toBeCloseTo(rest + control.inset, 2);
      // A border lands on whole device pixels (half a CSS pixel here), the clip between them.
      for (const [border, clip] of log) {
        const visible = border - Math.max(0, clip);
        expect(visible).toBeGreaterThan(rest - 0.51);
        expect(visible).toBeLessThan(rest + 0.01);
        expect(clip).toBeLessThanOrEqual(control.inset);
      }
    });
  }
}

test('with no press, a held control clips nothing', async ({ page }) => {
  await page.goto('/press.html?none');
  for (const control of controls) {
    const { log } = await frames(page, control);
    expect(new Set(log.map(([border, clip]) => `${border} ${clip}`)).size).toBe(1);
    await page.mouse.move(0, 0);
  }
});
