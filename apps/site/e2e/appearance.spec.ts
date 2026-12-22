import { expect, expectAccessible, tabTo, test } from './support';

const root = 'html';

test('the address sets the dials before any bundle runs, and they persist', async ({ page }) => {
  await page.route('**/_next/static/**/*.js', (route) => route.abort());
  await page.goto('/pricing?language=technical&scheme=dark');
  await expect(page.locator(root)).toHaveAttribute('data-able-language', 'technical');
  await expect(page.locator(root)).toHaveAttribute('data-able-scheme', 'dark');
  await expect(page.locator(root)).not.toHaveAttribute('data-able-texture');
  await expect(page.locator(root)).toHaveCSS('background-color', 'rgb(11, 13, 16)');
  await expect(page.locator('meta[name="theme-color"][media="(prefers-color-scheme: dark)"]')).toHaveAttribute('content', '#0B0D10');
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
  await expect(page.locator('meta[name="theme-color"]')).toHaveCount(2);
  await expect(page.locator('meta[data-theme="light"]')).toHaveAttribute('content', '#FFFFFF');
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

test('the page, local bands and browser colours follow a live change of look', async ({ page }) => {
  await page.goto('/pricing?language=friendly&scheme=light');
  const html = page.locator(root);
  const footer = page.getByRole('contentinfo');
  const tags = page.locator('meta[name="theme-color"]');
  const colors = async (light: string, dark: string) => {
    await expect(tags).toHaveCount(2);
    for (const [scheme, value] of Object.entries({ light, dark })) {
      await expect(page.locator(`meta[name="theme-color"][media="(prefers-color-scheme: ${scheme})"]`)).toHaveAttribute('content', value);
    }
  };
  await expect(html).toHaveAttribute('data-able-texture', 'grain');
  await expect(html).toHaveCSS('background-color', 'rgb(251, 248, 243)');
  await expect(page.locator('.able-Texture')).toHaveCount(0);
  await colors('#FBF8F3', '#15130F');

  await footer.getByText('Technical', { exact: true }).click();
  await expect(html).not.toHaveAttribute('data-able-texture');
  await expect(html).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await expect(page.locator('.able-Texture')).toHaveCount(2);
  for (const band of ['.able-Pricing', '.able-CTA']) {
    await expect(page.locator(band + ' > .able-Texture')).toHaveAttribute('data-kind', 'dots');
  }
  await colors('#FFFFFF', '#0B0D10');

  await footer.getByText('Friendly', { exact: true }).click();
  await expect(html).toHaveAttribute('data-able-texture', 'grain');
  await expect(page.locator('.able-Texture')).toHaveCount(0);
  await colors('#FBF8F3', '#15130F');
});
