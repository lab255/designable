import { expect, test, type Page } from '@playwright/test';

// Pages that differ only in the order their stylesheets load.
const GOOD = ['layers-tailwind-able', 'layers-able-tailwind', 'able-tailwind'];

const open = async (page: Page, order: string, query = '') => {
  await page.goto(`/order-${order}.html${query}`);
  await expect(page.getByTestId('bare-button')).toBeVisible();
};

// Preflight sets these on everything, and none of them can be seen here. The
// box model itself is left out because the sizes it leads to are compared.
const UNSEEN = ['box-sizing', 'tab-size', 'text-size-adjust', '-webkit-text-size-adjust', '-webkit-tap-highlight-color'];

/** Every computed value that shows, of every element in the component gallery and of its drawn layers. */
const snapshot = (page: Page) => page.evaluate((unseen) => {
  const out: Record<string, string> = {};
  [...document.querySelectorAll('#components, #components *')].forEach((element, i) => {
    // The native control behind a drawn one: clipped to nothing, or transparent.
    if (element.matches('option, select, input:is([type="radio"], [type="checkbox"], [type="range"])')) return;
    for (const pseudo of [null, '::before', '::after']) {
      const style = getComputedStyle(element, pseudo);
      if (pseudo && style.content === 'none') continue;
      const px = (...names: string[]) => names.reduce((sum, name) => sum + (parseFloat(style.getPropertyValue(name)) || 0), 0);
      for (const name of style) {
        if (name.startsWith('--') || unseen.includes(name)) continue;
        if (name === 'vertical-align' && !style.display.startsWith('inline')) continue;
        // The style of a border with no width.
        const side = /^border-(.+)-style$/.exec(name)?.[1];
        if (side && style.getPropertyValue(`border-${side}-width`) === '0px') continue;
        // A size as its outer edge, whichever box it was given for.
        const axis = { width: ['left', 'right'], 'inline-size': ['left', 'right'], height: ['top', 'bottom'], 'block-size': ['top', 'bottom'] }[name];
        const outer = axis && style.boxSizing === 'content-box' && style.getPropertyValue(name).endsWith('px');
        out[`${i} ${element.tagName.toLowerCase()}.${element.getAttribute('class') ?? ''}${pseudo ?? ''} ${name}`] = outer ? `${px(name, ...axis.flatMap((side) => [`border-${side}-width`, `padding-${side}`]))}px` : style.getPropertyValue(name);
      }
    }
  });
  return out;
}, UNSEEN);

/** What differs. */
const changes = (a: Record<string, string>, b: Record<string, string>) =>
  Object.keys({ ...a, ...b }).filter((key) => a[key] !== b[key]).map((key) => `${key}: ${a[key]} -> ${b[key]}`);

for (const order of GOOD) {
  test.describe(order, () => {
    test('a utility beats the reset on a plain button', async ({ page }) => {
      await open(page, order);
      const button = page.getByTestId('bare-button');
      await expect(button).toHaveCSS('padding-inline-start', '16px');
      await expect(button).toHaveCSS('border-top-width', '1px');
    });

    test('a component keeps its own padding and edge', async ({ page }) => {
      await open(page, 'able-only');
      const read = () => page.getByTestId('able-button').evaluate((el) => [getComputedStyle(el).paddingInlineStart, getComputedStyle(el, '::after').borderTopWidth, el.getBoundingClientRect().height]);
      const alone = await read();
      expect(alone[0]).not.toBe('0px');
      await open(page, order);
      expect(await read()).toEqual(alone);
    });

    test('a utility beats a component', async ({ page }) => {
      await open(page, order);
      const button = page.getByTestId('able-utility');
      await expect(button).toHaveCSS('padding-inline-start', '48px');
      await expect(button).toHaveCSS('border-top-left-radius', '0px');
      const amber = await page.evaluate(() => {
        const probe = document.body.appendChild(Object.assign(document.createElement('i'), { style: 'color: var(--color-amber-300)' }));
        const color = getComputedStyle(probe).color;
        probe.remove();
        return color;
      });
      expect(await button.evaluate((el) => getComputedStyle(el, '::after').backgroundColor)).toBe(amber);
    });

    for (const query of ['', '?language=technical', '?scope=tokens']) {
      test(`preflight does not change a component ${query}`, async ({ page }) => {
        await open(page, 'able-only', query);
        const alone = await snapshot(page);
        await open(page, order, query);
        expect(changes(alone, await snapshot(page))).toEqual([]);
      });
    }
  });
}

test('without layers.css, the provider\'s kit stylesheet still keeps the utilities on top', async ({ page }) => {
  // Tailwind loads first here. The kit's own stylesheet names the whole layer
  // order, and React places it ahead of the links, so a utility still wins.
  await open(page, 'tailwind-able');
  await expect(page.getByTestId('bare-button')).toHaveCSS('padding-inline-start', '16px');
});

test('the tokens scope leaves the app its own elements', async ({ page }) => {
  const read = () => page.evaluate(() => ['heading', 'paragraph', 'anchor', 'list', 'bare-button'].map((id) => {
    const { font, color, margin, padding, textDecorationLine, listStyleType, appearance } = getComputedStyle(document.querySelector(`[data-testid="${id}"]`)!);
    return { id, font, color, margin, padding, textDecorationLine, listStyleType, appearance };
  }));
  await open(page, 'able-only', '?bare');
  const untouched = await read();
  await open(page, 'able-only', '?scope=tokens');
  expect(await read()).toEqual(untouched);
  await open(page, 'able-only');
  expect(await read()).not.toEqual(untouched);
});

test('tables are the same size in either scope, with or without preflight', async ({ page }) => {
  const read = () => page.locator('#tables :is(table, tr, th, td)').evaluateAll((all) => all.map((el) => {
    const { width, height } = el.getBoundingClientRect();
    return `${el.tagName} ${width.toFixed(1)} x ${height.toFixed(1)}`;
  }));
  await open(page, 'able-only');
  await expect(page.locator('#tables table')).toHaveCount(2);
  const full = await read();
  for (const order of ['able-only', ...GOOD]) {
    await open(page, order, '?scope=tokens');
    await expect.poll(read, order).toEqual(full);
  }
});

test('a compact region is tighter', async ({ page }) => {
  await open(page, 'layers-tailwind-able');
  const height = (id: string) => page.getByTestId(id).evaluate((el) => (el.querySelector('button') ?? el).getBoundingClientRect().height);
  expect(await height('compact')).toBeLessThan(await height('able-button'));
  expect(await height('compact')).toBeGreaterThanOrEqual(24);
});

test.describe('settings page', () => {
  test('follows a dark class on the root', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/index.html');
    const read = () => page.evaluate(() => {
      const of = (selector: string, pseudo?: string) => getComputedStyle(document.querySelector(selector)!, pseudo);
      return { page: of('main').color, surface: of('section').backgroundColor, field: of('input').color, primary: document.documentElement.style.getPropertyValue('--primary'), bridged: of('[data-testid="bridged"]').backgroundColor };
    });
    const light = await read();
    await page.getByRole('switch', { name: 'Dark' }).focus();
    await page.keyboard.press('Space');
    await expect(page.locator('html')).toHaveClass(/dark/);
    const dark = await read();
    for (const key of Object.keys(light) as (keyof typeof light)[]) expect(dark[key], key).not.toBe(light[key]);
    expect(dark.page).toBe(dark.field);
  });

  test('uses the control heights and radii it asked for', async ({ page }) => {
    await page.goto('/index.html');
    const save = page.getByRole('button', { name: 'Save changes' });
    expect((await save.boundingBox())!.height).toBe(36);
    await expect(save).toHaveCSS('border-top-left-radius', '6px');
    await expect(page.locator('section')).toHaveCSS('border-top-left-radius', '10px');
  });

  test('does not scroll sideways at 320 px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/index.html');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });
});
