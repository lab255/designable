import { expect, test, type Locator, type Page } from '@playwright/test';

/** Whether the middle of an element is what a pointer would meet there. */
const onTop = (target: Locator) => target.evaluate((element) => {
  const box = element.getBoundingClientRect();
  return element.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
});
const level = (target: Locator) => target.evaluate((element) => getComputedStyle(element).zIndex);

/** Opens each kind of overlay in `scope` and returns the surface that floats. */
const openers: Record<string, (page: Page, scope: Page | Locator) => Promise<Locator>> = {
  Menu: async (page, scope) => {
    await scope.getByRole('button', { name: 'Menu', exact: true }).click();
    return page.locator('.able-Popover');
  },
  Submenu: async (page, scope) => {
    await scope.getByRole('button', { name: 'Menu', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Move to' }).press('ArrowRight');
    await expect(page.getByRole('menuitem', { name: 'Archive' })).toBeVisible();
    return page.locator('.able-Popover').last();
  },
  Select: async (page, scope) => {
    await scope.getByRole('button', { name: /^Select|Select$/ }).first().click();
    return page.locator('.able-Popover');
  },
  ComboBox: async (page, scope) => {
    await scope.getByRole('combobox', { name: 'Combo box' }).fill('T');
    return page.locator('.able-Popover');
  },
  DatePicker: async (page, scope) => {
    await scope.locator('.able-DatePicker').getByRole('button').last().click();
    return page.locator('.able-Popover');
  },
  Tooltip: async (page, scope) => {
    await page.keyboard.press('Tab'); // Focus shows a tooltip only after the keyboard has been used.
    await scope.getByRole('button', { name: 'Tooltip' }).focus();
    return page.locator('.able-Tooltip');
  },
};

for (const [name, show] of Object.entries(openers)) {
  test(`${name}: the kit sets its level`, async ({ page }) => {
    for (const [query, expected] of [['', '1000'], ['?base=2000', '3000'], ['?overlay=50', '50'], ['?nested=3000', '4000']] as const) {
      await page.goto(`/stacking.html${query}`);
      const surface = await show(page, page);
      await expect(surface).toBeVisible();
      expect(await level(surface), query).toBe(expected);
    }
  });

  test(`${name}: opens above the dialog it is in`, async ({ page }) => {
    await page.goto('/stacking.html');
    await page.getByRole('button', { name: 'Dialog' }).click();
    const surface = await show(page, page.getByRole('dialog', { name: 'In a dialog' }));
    await expect(surface).toBeVisible();
    expect(await onTop(surface)).toBe(true);
  });
}

test('a toast raised while a menu is open is on top of it', async ({ page }) => {
  await page.goto('/stacking.html?big');
  const menu = await openers.Menu!(page, page);
  await expect(menu).toBeVisible();
  await page.evaluate(() => (window as unknown as { raiseToast(): void }).raiseToast());
  const toast = page.locator('.able-Toast');
  await expect(toast).toBeVisible();
  const [over, under] = [(await toast.boundingBox())!, (await menu.boundingBox())!];
  expect(under.y + under.height, 'the menu reaches under the toast').toBeGreaterThan(over.y);
  expect(under.x + under.width).toBeGreaterThan(over.x);
  expect(await onTop(toast)).toBe(true);
});

test('a level set by the caller wins', async ({ page }) => {
  await page.goto('/stacking.html');
  await page.getByRole('button', { name: 'Set my own level' }).click();
  expect(await level(await openers.Menu!(page, page))).toBe('7');
});
