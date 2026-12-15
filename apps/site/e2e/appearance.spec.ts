import { expect, expectAccessible, tabTo, test } from './support';

const root = 'html';

test('the address sets the dials before any bundle runs, and they persist', async ({ page }) => {
  await page.route('**/_next/static/**/*.js', (route) => route.abort());
  await page.goto('/pricing?language=technical&scheme=dark');
  await expect(page.locator(root)).toHaveAttribute('data-able-language', 'technical');
  await expect(page.locator(root)).toHaveAttribute('data-able-scheme', 'dark');
  await page.goto('/docs');
  await expect(page.locator(root)).toHaveAttribute('data-able-language', 'technical');
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe('dark');
});

test('nonsense in the address or in storage falls back', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('tarnwell-appearance', '{"language":"__proto__","scheme":7'));
  await page.goto('/?language=baroque&scheme=plaid');
  await expect(page.locator(root)).toHaveAttribute('data-able-language', 'friendly');
  await expect(page.locator(root)).toHaveAttribute('data-able-scheme', 'auto');
});

test('the switcher works by keyboard, names its state and reaches what is portalled', async ({ page }) => {
  await page.goto('/');
  const trigger = page.getByRole('banner').getByRole('button', { name: 'Appearance' });
  await expect(page.getByRole('banner').getByRole('radiogroup')).toHaveCount(0); // Only the button, until it is pressed.
  await tabTo(page, trigger, 12);
  await page.keyboard.press('Enter');
  const panel = page.getByRole('dialog', { name: 'Appearance' });
  await expect(panel).toBeVisible();
  await tabTo(page, panel.getByRole('radiogroup', { name: 'Design language' }), 4);
  await page.keyboard.press('ArrowRight');
  await expect(panel.getByRole('radio', { name: 'Technical' })).toBeChecked();
  await expect(page.locator(root)).toHaveAttribute('data-able-language', 'technical');
  await expect(page.locator('.able-Popover')).toHaveAttribute('data-able-language', 'technical');
  await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator(root)).toHaveAttribute('data-able-scheme', 'dark');
  await expectAccessible(page);
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(trigger).toBeFocused();
  await page.reload();
  await expect(page.locator(root)).toHaveAttribute('data-able-language', 'technical');
  await expect(page.getByRole('contentinfo').getByRole('radio', { name: 'Dark' })).toBeChecked();
});

test('the mobile menu holds the same controls', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  const menu = page.getByRole('dialog', { name: 'Menu' });
  await menu.getByText('Technical').click();
  await expect(page.locator(root)).toHaveAttribute('data-able-language', 'technical');
  await expectAccessible(page);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Menu', exact: true })).toBeFocused();
});
