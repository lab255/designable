import { expect, go, scan, tabTo, test, undo } from './kit';

// Every journey is keyboard only: no click, no fill, no focus call.

test('onboard and import data', async ({ page }) => {
  await page.goto('/sign-in');
  await scan(page, 'sign in');
  await tabTo(page, page.getByRole('link', { name: 'Set up a workspace' }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'Set up your workspace' })).toBeVisible();

  const next = page.getByRole('button', { name: 'Continue' });
  await tabTo(page, next);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('textbox', { name: 'Company name' }), 'an empty name is refused and focused').toBeFocused();
  await scan(page, 'company step with an error');
  await page.keyboard.type('Larkspur Supply');
  await tabTo(page, next);
  await page.keyboard.press('Enter');

  await expect(page.getByRole('heading', { name: 'What would you like to bring in?' })).toBeVisible();
  await scan(page, 'what step');
  await tabTo(page, next);
  await page.keyboard.press('Enter');

  const sample = page.getByRole('button', { name: 'Use the sample file' });
  await scan(page, 'file step');
  await tabTo(page, sample);
  await page.keyboard.press('Enter');
  await expect(page.getByText(/Uploaded, /)).toBeVisible();
  await tabTo(page, next);
  await page.keyboard.press('Enter');

  await expect(page.getByRole('heading', { name: 'Match your columns' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Trade price/ })).toBeVisible();
  await scan(page, 'match step');
  await tabTo(page, next);
  await page.keyboard.press('Enter');

  await expect(page.getByRole('heading', { name: '3 rows need a look' })).toBeVisible();
  await scan(page, 'check step');
  const prices = page.getByRole('textbox', { name: 'Price' });
  await tabTo(page, prices.nth(0));
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('12.50');
  await tabTo(page, prices.nth(1));
  await page.keyboard.type('3.10');
  await tabTo(page, page.getByRole('checkbox', { name: 'Skip this row' }).nth(2));
  await page.keyboard.press('Space');
  await expect(page.getByRole('heading', { name: 'Everything checks out' })).toBeVisible();
  await tabTo(page, page.getByRole('button', { name: 'Import 15 products' }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: '15 products imported' })).toBeFocused();
  await scan(page, 'import finished');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.getByText('TM-4006').first()).toBeVisible();
  await expect(page).toHaveURL(/q=TM/);
});

test('find and fix a failing order', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'All failed' })).toBeVisible();
  await go(page, 'orders');
  await expect(page.getByRole('heading', { level: 1, name: 'Orders' })).toBeFocused();

  // A phone keeps the filters behind one button.
  if (page.viewportSize()!.width < 640) {
    await tabTo(page, page.getByRole('button', { name: 'Filters' }));
    await page.keyboard.press('Enter');
  }
  await tabTo(page, page.getByRole('button', { name: 'Status', exact: true }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('menu', { name: 'Status' })).toBeVisible();
  await page.keyboard.type('Fail');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/status=failed/);
  await expect(page.getByText('1–16 of 16 orders')).toBeVisible();
  await scan(page, 'failed orders');

  const grid = page.getByRole('grid', { name: 'Orders' });
  await tabTo(page, grid);
  const row = grid.getByRole('row').filter({ hasText: 'MP-58214' });
  for (let i = 0; i < 20 && !(await row.evaluate((el) => el === document.activeElement)); i += 1) await page.keyboard.press('ArrowDown');
  await expect(row).toBeFocused();
  await page.keyboard.press('Enter');

  await expect(page.getByRole('heading', { level: 1, name: 'MP-58214' })).toBeFocused();
  await expect(page.getByText('The carrier cannot verify the address').first()).toBeVisible();
  await scan(page, 'failed order');
  await tabTo(page, page.getByRole('link', { name: 'Correct address' }));
  await page.keyboard.press('Enter');

  const postcode = page.getByRole('textbox', { name: /Postcode/ });
  await expect(postcode).toBeFocused();
  await page.keyboard.press('Enter');
  // The summary above the form says the same words, so look for the field's own message.
  const postcodeField = page.locator('.able-Field').filter({ has: postcode });
  await expect(postcodeField.getByText('This postcode is incomplete. Enter it in full, like BS1 4DJ.')).toBeVisible();
  await expect(postcode, 'a refused save returns to the field').toBeFocused();
  await scan(page, 'order form with an error');
  await page.keyboard.press('End');
  await page.keyboard.type('DJ');
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL(/\/orders\/MP-58214$/);
  const main = page.getByRole('main');
  await expect(main.getByText('Picking', { exact: true }).first()).toBeVisible();
  await expect(main.getByText('BS1 4DJ')).toBeVisible();
  await undo(page);
  await expect(main.getByText('Failed', { exact: true }).first()).toBeVisible();
  await expect(main.getByText('The carrier cannot verify the address').first()).toBeVisible();
});

test('bulk reassign from the inbox', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'All failed' })).toBeVisible();
  await go(page, 'inbox');
  const list = page.getByRole('grid', { name: 'Conversations' });
  await expect(list).toBeVisible();
  await scan(page, 'inbox');
  await tabTo(page, list);
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Space');
  await expect(page.getByText('3 selected')).toBeVisible();
  await expect(page, 'the selection is in the address').toHaveURL(/sel=T-7300,T-7299,T-7298/);
  await scan(page, 'inbox with a selection');
  const bulk = page.getByRole('group', { name: 'Actions for selected conversations' });
  await tabTo(page, bulk.getByRole('button', { name: 'Assign' }), { back: true });
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Assign 3 conversations' });
  await expect(dialog.getByRole('combobox', { name: /Assign to/ })).toBeFocused();
  await page.keyboard.type('Declan Marsh');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await scan(page, 'assign dialog');
  await tabTo(page, dialog.getByRole('button', { name: 'Assign', exact: true }));
  await page.keyboard.press('Enter');
  await expect(page.getByText('3 conversations assigned to Declan Marsh').first()).toBeVisible();
  await expect(dialog).toBeHidden();
  for (const i of [0, 1, 2]) await expect(list.getByRole('row').nth(i)).toContainText('Declan Marsh');
  await expect(list.locator('[role=row]:focus'), 'focus is back in the list').toHaveCount(1);
  await undo(page);
  await expect(list.getByRole('row').nth(0)).toContainText('Unassigned');
});

test('recover from an offline save', async ({ page, context }) => {
  await page.goto('/orders/MP-58214/edit');
  const note = page.getByRole('textbox', { name: /Delivery instructions/ });
  await expect(note).toBeVisible();
  await context.setOffline(true);
  await expect(page.getByText(/Showing data from/)).toBeVisible();
  await tabTo(page, note);
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('Ring the bell at gate 2.');
  const postcode = page.getByRole('textbox', { name: /Postcode/ });
  await tabTo(page, postcode, { back: true });
  await page.keyboard.type('BS1 4DJ');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/orders\/MP-58214$/);
  await expect(page.getByText('Ring the bell at gate 2.')).toBeVisible();
  const sync = page.getByRole('button', { name: /Offline, 1 waiting/ });
  await expect(sync).toBeVisible();
  await scan(page, 'offline with a change waiting');
  await context.setOffline(false);
  await expect(page.getByText('Your change was sent').first()).toBeVisible();
  await expect(page.getByRole('button', { name: /waiting/ })).toHaveCount(0);
  await expect(page.getByText('Ring the bell at gate 2.')).toBeVisible();
});

test('a refused save keeps the work, and leaving asks first', async ({ page }) => {
  await page.goto('/orders/MP-58214/edit?demo=save-fails&focus=postcode');
  await expect(page.getByRole('textbox', { name: /Postcode/ })).toBeFocused();
  await page.keyboard.press('End');
  await page.keyboard.type('DJ');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Your changes are not saved')).toBeVisible();
  await expect(page.locator('#save-problem'), 'focus is on what went wrong').toBeFocused();
  await expect(page.getByRole('textbox', { name: /Postcode/ })).toHaveValue('BS1 4DJ');
  await scan(page, 'refused save');
  await go(page, 'inbox');
  const ask = page.getByRole('alertdialog', { name: 'Leave without saving?' });
  await expect(ask.getByRole('button', { name: 'Keep editing' })).toBeFocused();
  await scan(page, 'leave dialog');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/edit/);
  await expect(page.getByRole('textbox', { name: /Postcode/ })).toHaveValue('BS1 4DJ');
});
