import { expect, expectAccessible, expectArrived, navigate, tabTo, test } from './support';

/** Someone deciding whether to buy, without touching the mouse: home, product, pricing, request a demo. */
test('evaluate and request a demo', async ({ page, open, language, scheme }) => {
  test.setTimeout(90_000);
  await open('/');
  const main = page.getByRole('main');

  await test.step('the skip link is first and works', async () => {
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
    await expect(page.getByRole('link', { name: 'Skip to content' })).toBeInViewport();
    await page.keyboard.press('Enter');
    await expect(main).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(main.getByRole('link', { name: 'Request a demo' }).first()).toBeFocused();
  });

  await test.step('to the product', async () => {
    await navigate(page, 'Product');
    await expectArrived(page, /\/product$/, /One small thing on the shelf/);
    await expect(page.locator('html')).toHaveAttribute('data-able-language', language);
    await expect(page.locator('html')).toHaveAttribute('data-able-scheme', scheme);
  });

  await test.step('to pricing, and compare billing', async () => {
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(main.getByRole('link', { name: 'See pricing' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expectArrived(page, /\/pricing$/, 'Less than one lost shelf');

    await page.keyboard.press('Tab');
    await expect(page.getByRole('radio', { name: /Annual/ })).toBeFocused();
    const store = page.getByRole('article', { name: 'Store' });
    await expect(store).toContainText('£5');
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByRole('radio', { name: 'Monthly' })).toBeChecked();
    await expect(store).toContainText('£6');

    const table = page.getByRole('table', { name: /plan includes/ });
    await expect(table.getByRole('columnheader', { name: 'Store' })).toBeAttached();
    await expect(table.getByRole('row', { name: /Phone calls/ }).getByRole('img', { name: /ncluded/ }).first()).toBeVisible();

    const question = page.getByRole('button', { name: 'Do I need Wi-Fi?' });
    await tabTo(page, question);
    await page.keyboard.press('Enter');
    await expect(question).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByText('Each tag has its own mobile connection')).toBeVisible();
    await page.keyboard.press('Shift+Tab');
    await tabTo(page, main.getByRole('link', { name: 'Request a demo' }).last());
    await page.keyboard.press('Enter');
    await expectArrived(page, /\/contact$/, 'Bring us your worst fridge');
  });

  await test.step('an empty form explains itself', async () => {
    await page.keyboard.press('Tab');
    const name = page.getByRole('textbox', { name: /Full name/ });
    await expect(name).toBeFocused();
    await page.keyboard.press('Enter');
    const summary = page.getByRole('group', { name: 'Fix 4 problems to continue' });
    await expect(summary).toBeFocused();
    await expectAccessible(page);
    await page.keyboard.press('Tab');
    await expect(summary.getByRole('link', { name: 'Enter your name.' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(name).toBeFocused();
    await expect(name).toHaveAccessibleDescription(/Enter your name/);
  });

  await test.step('it is filled in, with one mistake caught on the way', async () => {
    await page.keyboard.type('Ada Okafor');
    await page.keyboard.press('Tab');
    const email = page.getByRole('textbox', { name: /Work email/ });
    await page.keyboard.type('ada.example.com');
    await page.keyboard.press('Tab');
    await expect(email).toHaveAccessibleDescription(/name@example\.com/);
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type('ada@example.com');
    await page.keyboard.press('Tab');
    await expect(email).not.toHaveAttribute('aria-invalid', 'true');
    await page.keyboard.type('Foundry Lane Bakery');
    await page.keyboard.press('Tab');
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('radio', { name: '11 to 50' })).toBeChecked();
    await page.keyboard.press('Tab');
    await page.keyboard.type('The walk-in, at night.');
    await page.keyboard.press('Tab');
    await expect(main.getByRole('button', { name: 'Request a demo' })).toBeFocused();
    await page.keyboard.press('Enter');
    const thanks = page.getByRole('heading', { name: 'Thank you, Ada' });
    await expect(thanks).toBeFocused();
    await expect(main).toContainText('ada@example.com');
    await expectAccessible(page);
  });
});
