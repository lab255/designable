import { expect, expectAccessible, pages, readThrough, test } from './support';

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the site is complete', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('banner').getByRole('link', { name: 'Pricing' })).toBeVisible();
    for (const text of ['The record writes itself', 'Eighty-three are fine.', 'Ninety days of memory', 'Try it in your worst fridge']) {
      const item = page.getByText(text).first();
      await item.scrollIntoViewIfNeeded();
      await expect(item).toBeVisible();
    }
    await page.goto('/pricing');
    // The answers are native `details`: closed, and they open without a script.
    await page.getByText('Do I need Wi-Fi?').click();
    await expect(page.getByText('Each tag has its own mobile connection')).toBeVisible();
    await page.setViewportSize({ width: 320, height: 640 });
    await expect(page.getByRole('banner').getByRole('link', { name: 'Changelog' })).toBeVisible();
  });

  test('a demo can be requested, mistakes and all', async ({ page }) => {
    await page.goto('/contact');
    const main = page.getByRole('main');
    await page.getByRole('textbox', { name: /Full name/ }).fill('Ada Okafor');
    await page.getByRole('textbox', { name: /Work email/ }).fill('ada.example');
    await main.getByRole('button', { name: 'Request a demo' }).click();
    await expect(page.getByRole('group', { name: 'Fix 3 problems to continue' })).toBeVisible();
    await expect(page.getByRole('textbox', { name: /Full name/ })).toHaveValue('Ada Okafor');
    await page.getByRole('textbox', { name: /Work email/ }).fill('ada@example.com');
    await page.getByRole('textbox', { name: /Company/ }).fill('Foundry Lane Bakery');
    await page.getByText('1 to 10').click();
    await main.getByRole('button', { name: 'Request a demo' }).click();
    await expect(page.getByRole('heading', { name: 'Thank you, Ada' })).toBeVisible();
  });
});

test('a request that fails keeps what was written', async ({ page }) => {
  await page.goto('/contact');
  await page.getByRole('textbox', { name: /Full name/ }).fill('Ada Okafor');
  await page.getByRole('textbox', { name: /Work email/ }).fill('ada@down.example');
  await page.getByRole('textbox', { name: /Company/ }).fill('Foundry Lane Bakery');
  await page.getByText('1 to 10').click();
  const send = page.getByRole('main').getByRole('button', { name: 'Request a demo' });
  await send.click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Your request was not sent');
  await expect(page.getByRole('textbox', { name: /Full name/ })).toHaveValue('Ada Okafor');
  await page.context().setOffline(true);
  await page.getByRole('textbox', { name: /Work email/ }).fill('ada@example.com');
  await send.click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Your request was not sent');
  await page.context().setOffline(false);
  await send.click();
  await expect(page.getByRole('heading', { name: 'Thank you, Ada' })).toBeFocused();
});

test('sign in: a mistake, the link, and another address', async ({ page }) => {
  await page.goto('/sign-in');
  const email = page.getByRole('textbox', { name: /Work email/ });
  await email.press('Enter');
  await expect(email).toBeFocused();
  await expect(email).toHaveAccessibleDescription('Enter your email address.');
  await email.fill('priya@example.com');
  await expect(email).not.toHaveAttribute('aria-invalid', 'true');
  await email.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'Check your inbox' })).toBeFocused();
  await page.getByRole('button', { name: 'Send it again' }).click();
  await expect(page.getByText('Sent again. Use the newest link.')).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Use a different address' }).click();
  await expect(email).toBeVisible();
});

test('nothing moves by itself, and nothing shifts', async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { shift: number }).shift = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as Array<PerformanceEntry & { value: number; hadRecentInput: boolean }>) if (!entry.hadRecentInput) (window as unknown as { shift: number }).shift += entry.value;
    }).observe({ type: 'layout-shift', buffered: true });
  });
  for (const path of ['/', '/product', '/pricing', '/contact']) {
    await page.goto(path);
    await readThrough(page);
    expect(await page.evaluate(() => (window as unknown as { shift: number }).shift), path).toBeLessThan(0.01);
    const loops = await page.evaluate(() => document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations === Infinity).length);
    expect(loops, path).toBe(0);
  }
});

test('with reduced motion the scene is an ordinary section', async ({ page }) => {
  const scene = page.locator('.tw-Estate');
  await page.goto('/');
  const pinned = await scene.evaluate((el) => el.getBoundingClientRect().height);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(() => scene.evaluate((el) => el.getBoundingClientRect().height)).toBeLessThan(pinned / 1.8);
  expect(await page.locator('.tw-Estate-zoom').evaluate((el) => getComputedStyle(el).scale)).toMatch(/^(none|1)$/);
});

/** 200 % zoom on a 1280 px window is a 640 px viewport; the spacing is WCAG 1.4.12's. */
for (const [name, width, css] of [
  ['200% zoom', 640, ''],
  ['text spacing', 320, '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-block-end: 2em !important; }'],
] as const) {
  test(`holds at ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 600 });
    for (const path of pages) {
      await page.goto(`${path}?language=${width === 640 ? 'technical' : 'friendly'}`);
      if (css) await page.addStyleTag({ content: css });
      const out = await page.evaluate(() => {
        const wide = document.documentElement.scrollWidth - innerWidth;
        // Text cut off by a box that cannot grow. Drawings are images, and are left out.
        const cut = [...document.querySelectorAll<HTMLElement>('main :is(p, a, h1, h2, h3, li, th, td, label, button)')]
          .filter((el) => !el.closest('[role="img"], [aria-hidden="true"], .tw-Exploded-drawing, .able-TextReveal, .able-visually-hidden'))
          .filter((el) => el.clientWidth > 0 && getComputedStyle(el).overflow !== 'visible' && (el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2))
          .map((el) => el.textContent?.slice(0, 40));
        return { wide, cut };
      });
      expect(out, path).toEqual({ wide: 0, cut: [] });
    }
  });
}

test('focus is never hidden under the header', async ({ page }) => {
  test.setTimeout(60_000);
  for (const path of ['/', '/pricing', '/docs/readings-api', '/contact']) {
    await page.goto(path);
    for (const key of ['Tab', 'Shift+Tab']) {
      for (let i = 0; i < 45; i += 1) {
        await page.keyboard.press(key);
        await page.waitForTimeout(30);
        const hidden = await page.evaluate(() => {
          const el = document.activeElement as HTMLElement;
          const header = document.querySelector('.able-SiteHeader')!;
          if (!el || el === document.body || header.contains(el)) return null;
          const box = el.getBoundingClientRect();
          return box.height > 0 && box.bottom <= header.getBoundingClientRect().bottom ? el.outerHTML.slice(0, 120) : null;
        });
        if (hidden) {
          // Smooth scrolling may still be on its way; what is truly covered stays covered.
          await expect.poll(() => page.evaluate(() => document.activeElement!.getBoundingClientRect().bottom <= document.querySelector('.able-SiteHeader')!.getBoundingClientRect().bottom), { message: `${path}: ${hidden}` }).toBe(false);
        }
      }
    }
  }
});

test('forced colours keep the one that matters visible', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto('/');
  const borders = await page.locator('.tw-Wall-unit').evaluateAll((units) => units.map((unit) => getComputedStyle(unit).borderTopWidth));
  expect(new Set(borders).size).toBe(2);
});

test('the comparison quotes the billing period chosen above it', async ({ page }) => {
  await page.goto('/pricing');
  const store = page.getByRole('table', { name: /plan includes/ }).getByRole('columnheader', { name: /Store/ });
  await expect(store).toContainText('£5');
  await page.getByText('Monthly', { exact: true }).click();
  await expect(store).toContainText('£6');
});
