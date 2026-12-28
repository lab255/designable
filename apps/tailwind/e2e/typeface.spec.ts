import { expect, test } from '@playwright/test';

test('the npm face paints Able and Tailwind text, including a compact region', async ({ page }) => {
  await page.goto('/typeface.html');
  await expect(page.getByRole('heading')).toBeVisible();
  const result = await page.evaluate(async () => {
    await document.fonts.ready;
    const styles = (selector: string) => getComputedStyle(document.querySelector(selector)!);
    // Give the host different typography so inheritance cannot mask a missing utility.
    document.querySelector<HTMLElement>('[data-able-density]')!.style.fontFamily = 'monospace';
    const bridge = styles('[data-able-density] > .font-sans');
    const fallback = styles('[data-able-kit] [data-able-kit] .font-sans');
    const width = (family: string) => {
      const sample = document.createElement('span');
      sample.style.cssText = 'position:absolute;white-space:nowrap;font-size:32px';
      sample.style.fontFamily = family;
      sample.textContent = 'Tide tables · North pier 08:45';
      document.body.append(sample);
      const w = sample.getBoundingClientRect().width;
      sample.remove();
      return w;
    };
    return {
      loaded: document.fonts.check('32px "Able Type Sans"'),
      sans: styles('[data-role="body"]').fontFamily,
      display: styles('h1').fontFamily,
      tracking: bridge.letterSpacing,
      bridge: bridge.fontFamily,
      system: fallback.fontFamily,
      fallbackTracking: fallback.letterSpacing,
      width: width(bridge.fontFamily),
      faceWidth: width('"Able Type Sans"'),
      fallbackWidth: width(fallback.fontFamily),
    };
  });
  expect(result.loaded).toBe(true);
  expect(result.bridge).toEqual(result.sans);
  expect(result.bridge).toContain('Able Type Sans');
  expect(result.display).toContain('Able Type Sans');
  expect(result.tracking).toBe('normal');
  expect(result.system).not.toContain('Able Type Sans');
  expect(result.fallbackTracking).not.toBe('normal');
  expect(result.width).toEqual(result.faceWidth);
  expect(Math.abs(result.width - result.fallbackWidth)).toBeGreaterThan(1);
});

test('a missing font file falls through to the nested system stack', async ({ page }) => {
  await page.route('**/*.woff2', route => route.abort());
  await page.goto('/typeface.html');
  await expect(page.getByRole('heading')).toBeVisible();
  const widths = await page.locator('.font-sans').evaluateAll(async elements => {
    await document.fonts.ready;
    return elements.map(element => {
      const sample = document.createElement('span');
      // Isolate the font. The opt-in scope keeps zero tracking on fallback,
      // while the compact system scope adds tracking at the callout size.
      sample.style.letterSpacing = 'normal';
      sample.textContent = 'High water at 08:45';
      element.append(sample);
      return sample.getBoundingClientRect().width;
    });
  });
  expect(widths).toHaveLength(2);
  expect(widths[0]).toBeGreaterThan(0);
  expect(widths[0]).toBe(widths[1]);
});

test('readouts slash the zero under the face, and not in a system kit nested in it', async ({ page }) => {
  await page.goto('/typeface.html');
  const lines = page.locator('.able-Readout-line');
  await expect(lines).toHaveCount(2);
  const numeric = await lines.evaluateAll(all => all.map(line => getComputedStyle(line).fontVariantNumeric));
  expect(numeric).toEqual(['tabular-nums slashed-zero', 'tabular-nums']);
});
