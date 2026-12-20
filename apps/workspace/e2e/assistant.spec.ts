import type { Locator, Page } from '@playwright/test';
import { test, expect, scan, tabTo } from './kit';

async function press(page: Page, target: Locator) {
  await tabTo(page, target);
  await page.keyboard.press('Enter');
}

async function ask(page: Page, text: string) {
  await expect(page.locator('h1')).toBeVisible();
  await page.keyboard.press('ControlOrMeta+.');
  await expect(page.getByRole('textbox', { name: 'Message the assistant' })).toBeFocused();
  await page.keyboard.type(text);
  await page.keyboard.press('Enter');
}

async function capture(page: Page, name: string) {
  await scan(page, name);
  await page.screenshot({ path: test.info().outputPath(name + '.png') });
}

test('re-plan three orders, reject Express and accept two changes', async ({ page }) => {
  await page.goto('/orders?due=late&warehouse=rotterdam');
  await ask(page, 'Re-plan the late Rotterdam orders.');
  const rows = page.locator('[data-agent-change]');
  await expect(rows).toHaveCount(3);
  await capture(page, 'plan');
  await tabTo(page, rows.first());
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(rows.last()).toBeFocused();
  await page.keyboard.press('Enter');
  const target = page.locator('[data-agent-target="orders/MP-58121/dispatch"]');
  await expect(target).toHaveAttribute('data-agent-located', 'true');
  await expect.poll(() => target.evaluate(el => el.closest('[role=row]')?.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Shift+F10');
  await press(page, page.getByRole('button', { name: 'Reject', exact: true }).and(page.locator('.able-AgentMarker-actions *')));
  await expect(target).toHaveAttribute('data-agent-state', 'idle');
  await page.keyboard.press('ControlOrMeta+.');
  await press(page, page.getByRole('button', { name: 'Accept 2 changes' }));
  await expect(page.getByText('2 orders updated').first()).toBeAttached();
  await expect(rows.filter({ has: page.getByText('Applied', { exact: true }) })).toHaveCount(2);
  if (page.viewportSize()!.width === 320) await page.keyboard.press('Escape');
  await expect(page.getByText('1–3 of 3 orders')).toBeVisible();
  await expect(target).toBeVisible();
});

test('correct a postcode from the property marker and undo it', async ({ page }) => {
  await page.goto('/orders/MP-58214');
  await ask(page, 'Check this address.');
  const marker = page.getByRole('button', { name: /Review suggestion for Postcode/ });
  await press(page, page.getByRole('button', { name: 'Show', exact: true }));
  await expect(marker).toBeVisible();
  await capture(page, 'address');
  await press(page, marker);
  await press(page, page.getByRole('button', { name: 'Accept', exact: true }).and(page.locator('.able-AgentMarker-actions *')));
  await expect(page.locator('.ws-Address')).toContainText('BS1 4DJ');
  await expect(page.getByText('1 order updated').first()).toBeVisible();
  await press(page, page.locator('.able-Toast').getByRole('button', { name: 'Undo' }));
  await expect(page.locator('.ws-Address')).not.toContainText('BS1 4DJ');
  await expect(page.locator('.ws-Address')).toContainText('Incomplete');
});

test('attach a purchase order, correct the scan and review the draft', async ({ page }) => {
  await page.goto('/orders/new');
  await press(page, page.getByRole('button', { name: 'Assistant', exact: true }));
  const chooser = page.waitForEvent('filechooser');
  await press(page, page.getByRole('button', { name: 'Attach files' }));
  await (await chooser).setFiles({ name: 'PO-2291.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') });
  await press(page, page.getByRole('button', { name: /Fill this order/ }));
  const marks = page.locator('main [data-agent-state="applied"]');
  await expect(marks).toHaveCount(7);
  await tabTo(page, page.getByRole('button', { name: 'Close assistant', exact: true }).first(), { back: true });
  await page.keyboard.press('Enter');
  await capture(page, 'draft');
  const postcode = page.getByRole('textbox', { name: /Postcode/ });
  await tabTo(page, postcode);
  await page.keyboard.type('BS1 4DJ');
  await expect(page.locator('main [data-agent-state="suggested"]')).toHaveCount(0);
  await page.keyboard.press('Enter');
  await expect(page.getByText(/unchecked field/).first()).toBeVisible();
  await expect(page.locator('#check-fills')).toBeFocused();
  await press(page, page.getByRole('button', { name: 'Check fields' }));
  for (let i = 0; i < 60 && await marks.count(); i++) await page.keyboard.press('Tab');
  await expect(marks).toHaveCount(0);
  await press(page, page.getByRole('button', { name: 'Create order' }));
  await expect(page.getByRole('heading', { name: 'MP-58232', level: 1 })).toBeVisible();
  await expect(page.locator('.ws-Address')).toContainText('BS1 4DJ');
});

test('Show follows the order across pages and filtered views', async ({ page }) => {
  await page.goto('/orders');
  await ask(page, 'Re-plan late orders.');
  const change = page.locator('[data-agent-change]').first();
  await tabTo(page, change);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/page=2/);
  const target = page.locator('[data-agent-target="orders/MP-58153/dispatch"]');
  await expect.poll(() => target.evaluate(el => el.closest('[role=row]')?.contains(document.activeElement))).toBe(true);
  await page.goto('/orders?status=failed');
  await ask(page, 'Re-plan late orders.');
  await tabTo(page, change);
  await page.keyboard.press('Enter');
  if (page.viewportSize()!.width !== 320) {
    await press(page, page.getByRole('button', { name: 'Show anyway' }));
  }
  await expect(page).toHaveURL(/q=MP-58153/);
  await expect(target).toHaveAttribute('data-agent-state', 'suggested');
});
