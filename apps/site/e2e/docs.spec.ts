import { expect, expectAccessible, expectArrived, navigate, tabTo, test } from './support';

/** Someone with a tag in one hand: find the article, jump to the part, carry on to the next. */
test('read the docs', async ({ page, open }) => {
  test.setTimeout(60_000);
  await open('/');
  await navigate(page, 'Docs');
  await expectArrived(page, /\/docs$/, 'Documentation');
  await expect(page).toHaveTitle('Docs · Tarnwell');

  const main = page.getByRole('main');
  await tabTo(page, main.getByRole('listitem').getByRole('link', { name: 'Place your first tag' }).last());
  await page.keyboard.press('Enter');
  await expectArrived(page, /\/docs\/first-tag$/, 'Place your first tag');
  await expect(page).toHaveTitle('Place your first tag · Docs · Tarnwell');

  const docs = page.getByRole('navigation', { name: 'Documentation' });
  const fold = docs.locator('summary');
  if (await fold.isVisible()) {
    await page.keyboard.press('Tab');
    await expect(fold).toBeFocused();
    await page.keyboard.press('Enter');
  }
  await expect(docs.locator('[aria-current="page"]:visible')).toHaveText('Place your first tag');

  const contents = page.getByRole('navigation', { name: 'On this page' });
  {
    // Beside the article where there is room; otherwise one line that opens.
    const toggle = contents.getByRole('button');
    if (await toggle.isVisible()) {
      await tabTo(page, toggle);
      await page.keyboard.press('Enter');
    }
    await tabTo(page, contents.getByRole('link', { name: 'Choose the spot' }));
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#place$/);
    const heading = page.getByRole('heading', { name: 'Choose the spot' });
    await expect(heading).toBeInViewport();
    // Not under the header.
    await expect.poll(() => heading.evaluate((el) => el.getBoundingClientRect().top)).toBeGreaterThan(60);
  }

  const steps = page.getByRole('navigation', { name: 'Previous and next article' });
  await steps.getByRole('link', { name: /How alerts decide/ }).focus();
  await page.keyboard.press('Enter');
  await expectArrived(page, /\/docs\/alerts$/, 'How alerts decide');
  await expectAccessible(page);

  await steps.getByRole('link', { name: /Place your first tag/ }).focus();
  await page.keyboard.press('Enter');
  await expectArrived(page, /\/docs\/first-tag$/, 'Place your first tag');

  await page.goBack();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('How alerts decide');
  await page.getByRole('navigation', { name: /Breadcrumb/i }).or(main.getByRole('list')).getByRole('link', { name: 'Docs', exact: true }).first().focus();
  await page.keyboard.press('Enter');
  await expectArrived(page, /\/docs$/, 'Documentation');
});
