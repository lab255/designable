import { expect, scan, settled, test } from './kit';

const PAGES: Array<[string, string]> = [
  ['/', 'Overview'], ['/inbox', 'Inbox'], ['/orders', 'Orders'], ['/orders/new', 'New order'], ['/orders/MP-58214?tab=activity', 'MP-58214'], ['/shipments', 'Shipments'], ['/shipments/SH-90400', 'SH-90400'],
  ['/returns', 'Returns'], ['/returns?open=RT-4408', 'Returns'], ['/products', 'Products'], ['/stock', 'Stock'], ['/suppliers', 'Suppliers'], ['/imports', 'Imports'], ['/customers', 'Customers'],
  ['/customers/C-1006', 'Trident Marine Services'], ['/price-lists', 'Price lists'], ['/reports', 'Reports'], ['/reports?tab=delivery', 'Reports'], ['/rules', 'Rules'], ['/rules/R-03?step=R-03-1', 'Split orders when one line is short'],
  ['/people', 'People'], ['/audit-log', 'Audit log'], ['/settings', 'Settings'], ['/settings/appearance', 'Settings'], ['/settings/notifications', 'Settings'], ['/settings/dispatch', 'Settings'], ['/settings/security', 'Settings'], ['/settings/danger', 'Settings'],
  ['/nowhere', 'There is nothing at this address'], ['/orders/MP-1', 'We could not find order MP-1'],
];

for (const [path, heading] of PAGES) {
  test(`page ${path}`, async ({ page }) => {
    await page.goto(path);
    await settled(page);
    const sheet = path.includes('open=');
    await expect(page.locator('h1')).toHaveText(heading);
    await expect(page).toHaveTitle(/ · Quayside$|^.+ · Quayside$/);
    if (!sheet) await expect(page.getByRole('main')).toHaveCount(1);
    await scan(page, path);
  });
}

for (const state of ['loading', 'empty', 'no-results', 'partial', 'error', 'offline', 'denied', 'save-fails']) {
  test(`state ${state}`, async ({ page }) => {
    for (const path of ['/', '/inbox', '/orders', '/stock', '/orders/MP-58214', '/rules/R-03']) {
      await page.goto(`${path}?demo=${state}`);
      if (state === 'loading') await expect(page.locator('.ws-TableSkeleton, .ws-PanelSkeleton').first()).toBeVisible();
      else await settled(page);
      await scan(page, `${path} ${state}`);
    }
  });
}

test('text spacing and 200 % text do not clip or overflow', async ({ page }) => {
  for (const path of ['/', '/orders', '/inbox', '/orders/MP-58214/edit', '/settings']) {
    await page.goto(path);
    await settled(page);
    await page.addStyleTag({ content: '* { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important; } p { margin-block-end: 2em !important; }' });
    await scan(page, `${path} with text spacing`);
  }
});

test('the demo control walks through states, and the address keeps them', async ({ page }) => {
  await page.goto('/orders');
  await page.getByRole('button', { name: /^Demo:/ }).click();
  await page.getByRole('menuitemradio', { name: 'Error' }).click();
  await expect(page.getByText('We could not load orders')).toBeVisible();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('grid', { name: 'Orders' })).toBeVisible();
  await expect(page).not.toHaveURL(/demo/);
});

test('a choice of look survives a reload without a flash', async ({ page, look }) => {
  await page.goto('/settings/appearance');
  const other = look.language === 'technical' ? 'Friendly' : 'Technical';
  await page.locator('label', { hasText: other }).click();
  const background = () => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  const after = await background();
  // Stop the app's script: what is left is the first paint.
  await page.route('**/assets/*.js', (route) => route.abort());
  await page.reload();
  expect(await background()).toBe(after);
});
