import { expect, test, type Page } from '@playwright/test';

// Two overlay libraries, nested both ways, with the inner one put inside the outer dialog.
const cases = [
  { outer: 'Able dialog', title: 'Share note', inner: 'Radix popover', item: (page: Page) => page.getByLabel('Link name') },
  { outer: 'Able dialog', title: 'Share note', inner: 'Radix menu', item: (page: Page) => page.getByRole('menuitem', { name: 'Can view' }) },
  { outer: 'Radix dialog', title: 'Move note', inner: 'Able menu', item: (page: Page) => page.getByRole('menuitem', { name: 'Duplicate' }) },
  { outer: 'Radix dialog', title: 'Move note', inner: 'Able popover', item: (page: Page) => page.getByLabel('Reason') },
  { outer: 'Radix dialog', title: 'Move note', inner: 'Able select', item: (page: Page) => page.getByRole('option', { name: 'Top shelf' }) },
  { outer: 'Radix dialog', title: 'Move note', inner: 'Able combo box', item: (page: Page) => page.getByRole('option', { name: 'Ash' }) },
];

for (const { outer, title, inner, item } of cases) {
  test.describe(`${inner} in a ${outer}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('/overlays.html');
      // By keyboard throughout: the trigger must take focus back at the end.
      await page.getByRole('button', { name: outer }).focus();
      await page.keyboard.press('Enter');
      await expect(page.getByRole('heading', { name: title })).toBeVisible();
      if (inner === 'Able combo box') await page.getByRole('combobox', { name: inner }).fill('A');
      else {
        await page.getByRole('button', { name: inner }).first().focus();
        await page.keyboard.press('Enter');
      }
      await expect(item(page)).toBeVisible();
    });

    test('can be reached and used', async ({ page }) => {
      // `getByRole` sees only what assistive technology does, so this also
      // proves neither library has hidden the other's overlay.
      await item(page).click();
      await expect(page.getByRole('heading', { name: title })).toBeVisible();
    });

    test('keeps focus inside', async ({ page }) => {
      for (let i = 0; i < 12; i += 1) {
        await page.keyboard.press(i % 3 ? 'Tab' : 'Shift+Tab');
        expect(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"], [role="menu"], [role="listbox"]'))).toBe(true);
      }
    });

    test('Escape closes one at a time and gives focus back', async ({ page }) => {
      await page.keyboard.press('Escape');
      await expect(item(page)).toHaveCount(0);
      await expect(page.getByRole('heading', { name: title })).toBeVisible();
      await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))).toBe(true);
      await page.keyboard.press('Escape');
      await expect(page.getByRole('heading', { name: title })).toHaveCount(0);
      await expect(page.getByRole('button', { name: outer })).toBeFocused();
    });

    test('a press outside closes it, and the page is usable afterwards', async ({ page }) => {
      await page.mouse.click(5, 700);
      await expect(item(page)).toHaveCount(0);
      if (await page.getByRole('heading', { name: title }).count()) await page.keyboard.press('Escape');
      await expect(page.getByRole('heading', { name: title })).toHaveCount(0);
      // Nothing left hidden, inert or locked.
      await expect(page.getByRole('heading', { name: 'Overlays' })).toBeVisible();
      await page.mouse.wheel(0, 300);
      await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
    });

    test('the page behind does not scroll', async ({ page }) => {
      await page.mouse.move(20, 700);
      await page.mouse.wheel(0, 300);
      await page.waitForTimeout(150);
      expect(await page.evaluate(() => scrollY)).toBe(0);
    });
  });
}

test('an Able submenu works in a Radix dialog', async ({ page }) => {
  await page.goto('/overlays.html');
  await page.getByRole('button', { name: 'Radix dialog' }).click();
  await page.getByRole('button', { name: 'Able menu' }).click();
  await page.getByRole('menuitem', { name: 'Move to' }).hover();
  await page.getByRole('menuitem', { name: 'Top shelf' }).click();
  await expect(page).toHaveTitle('Shelf');
  await expect(page.getByRole('heading', { name: 'Move note' })).toBeVisible();
});

// WCAG 1.4.13: the pointer can move onto the tooltip without it going away.
for (const [where, path, dialog, trigger] of [
  ['on the page', '/stacking.html', null, 'Tooltip'],
  ['in an Able dialog', '/stacking.html', 'Dialog', 'Tooltip'],
  ['in a Radix dialog', '/overlays.html', 'Radix dialog', 'Able tooltip'],
] as const) {
  test(`a tooltip ${where} stays while the pointer is on it`, async ({ page }) => {
    await page.goto(path);
    if (dialog) await page.getByRole('button', { name: dialog, exact: true }).click();
    const scope = dialog ? page.getByRole('dialog') : page.locator('main');
    await page.mouse.move(2, 2);
    await scope.getByRole('button', { name: trigger }).hover();
    const tip = page.locator('.able-Tooltip');
    await expect(tip).toBeVisible();
    const box = (await tip.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 8 });
    // Longer than React Aria waits before it closes one.
    await page.waitForTimeout(1200);
    await expect(tip).toBeVisible();
    // Pressing it is not pressing outside the dialog.
    await page.mouse.down();
    await page.mouse.up();
    if (dialog) await expect(page.getByRole('dialog')).toBeVisible();
    await page.mouse.move(2, 2);
    await expect(tip).toHaveCount(0);
  });
}

test('Select in Radix restores the trigger and releases the next scrim press', async ({ page }) => {
  await page.goto('/overlays.html');
  const opener = page.getByRole('button', { name: 'Radix dialog' });
  await opener.click();
  const select = page.locator('.able-Select-trigger');
  await select.focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(select).toHaveText('Top shelf');
  await expect(select).toBeFocused();
  await select.click();
  await page.getByRole('option', { name: 'Field notes' }).click();
  await expect(select).toHaveText('Field notes');
  await expect(select).toBeFocused();
  await select.click();
  await expect(page.getByRole('listbox')).toBeVisible();
  const panel = await page.locator('.app-panel').boundingBox();
  await page.mouse.click(panel!.x + 10, panel!.y + 10);
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await expect(select).toBeFocused();
  await page.mouse.click(10, 10);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(opener).toBeFocused();
});

test('a body-portalled Radix menu paints above Able and owns the first Escape', async ({ page }) => {
  await page.goto('/overlays.html?top-layer');
  const opener = page.getByRole('button', { name: 'Able dialog' });
  await opener.focus();
  await page.keyboard.press('Enter');
  const trigger = page.getByRole('button', { name: 'Radix menu' });
  await trigger.click();
  const menu = page.getByRole('menu');
  const level = await page.locator('.able-ModalOverlay').evaluate(node => Number(getComputedStyle(node).zIndex));
  expect(await menu.evaluate(node => Number(getComputedStyle(node).zIndex))).toBeGreaterThan(level);
  await page.getByRole('menuitem', { name: 'Can view' }).click();
  await expect(page).toHaveTitle('Can view');
  await expect(trigger).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('menuitem', { name: 'Can edit' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(opener).toBeFocused();
});
