import type { Locator, Page } from '@playwright/test';
import { test, expect, scan, tabTo } from './kit';

async function press(page: Page, target: Locator) {
  await tabTo(page, target);
  await page.keyboard.press('Enter');
}

async function ask(page: Page, text: string) {
  await expect(page.locator('h1')).toBeVisible();
  await page.keyboard.press('ControlOrMeta+.');
  await expect(page.getByRole('textbox', { name: 'Message Assistant' })).toBeFocused();
  await page.keyboard.type(text);
  await page.keyboard.press('Enter');
}

async function capture(page: Page, name: string) {
  // A status can cross-fade on the frame that first exposes the action.
  // Check the resting text in both colour schemes.
  await page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    await Promise.all(document.getAnimations().filter(a => Number(a.effect?.getComputedTiming().endTime) <= 500)
      .map(a => a.finished.catch(() => undefined)));
  });
  await scan(page, name);
  await page.screenshot({ path: test.info().outputPath(name + '.png') });
}

test('re-plan three orders, skip Express and approve two changes', async ({ page }) => {
  await page.goto('/orders?due=late&warehouse=rotterdam');
  await ask(page, 'Re-plan the late Rotterdam orders.');
  const rows = page.locator('[data-agent-row]');
  await expect(rows).toHaveCount(3);
  await capture(page, 'plan');
  await tabTo(page, rows.first());
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(rows.last()).toBeFocused();
  await page.keyboard.press('Enter');
  const target = page.locator('[data-agent-target="orders/MP-58121/service"]');
  await expect(target).toHaveAttribute('data-agent-located', 'true');
  await expect.poll(() => target.evaluate(el => el.closest('[role=row]')?.contains(document.activeElement))).toBe(true);
  // Let the table finish scrolling the focused cell into view before the
  // non-modal popover starts handling keyboard navigation.
  await expect(target).toBeInViewport();
  await page.evaluate(() => new Promise(requestAnimationFrame));
  await page.keyboard.press('Shift+F10');
  const tether = page.locator('.able-AgentTether');
  await expect(tether).toBeFocused();
  const skip = tether.getByRole('button', { name: 'Skip', exact: true });
  await expect(skip).toBeInViewport();
  await press(page, skip);
  await expect(target).toHaveAttribute('data-agent-state', 'idle');
  await page.keyboard.press('ControlOrMeta+.');
  await press(page, page.getByRole('button', { name: 'Approve 2' }).first());
  await expect(page.getByText(/2 orders rescheduled/).first()).toBeAttached();
  if (page.viewportSize()!.width === 320) await page.keyboard.press('Escape');
  await expect(page.getByText(/of 5 orders/)).toBeVisible();
  await expect(target).toBeVisible();
  await expect(page.locator('main [data-agent-state=changed]')).toHaveCount(3);
  await capture(page, 'retained');
});

test('correct a postcode from the property marker and undo it', async ({ page }) => {
  await page.goto('/orders/MP-58214');
  await ask(page, 'Check this address.');
  const marker = page.getByRole('button', { name: /Proposal for Postcode/ });
  await press(page, page.locator('[data-agent-row]').first());
  await expect(marker).toBeVisible();
  await capture(page, 'address');
  await press(page, marker);
  await press(page, page.getByRole('button', { name: 'Approve', exact: true }).and(page.locator('.able-AgentTether *')));
  await expect(page.locator('.ws-Address')).toContainText('BS1 4DJ');
  await expect(page.locator('.ws-Address [data-agent-state=changed]')).toBeVisible();
  await press(page, page.getByRole('button', { name: 'Changed for Postcode' }));
  await press(page, page.locator('.able-AgentTether').getByRole('button', { name: 'Undo' }));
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
  const marks = page.locator('main [data-agent-state="changed"]');
  await expect(marks).toHaveCount(7);
  await tabTo(page, page.getByRole('button', { name: 'Close assistant', exact: true }).first(), { back: true });
  await page.keyboard.press('Enter');
  await capture(page, 'draft');
  const postcode = page.getByRole('textbox', { name: /Postcode/ });
  await tabTo(page, postcode);
  await page.keyboard.type('BS1 4DJ');
  await page.keyboard.press('Tab');
  await expect(page.locator('main [data-agent-state="question"]')).toHaveCount(0);
  await expect(marks).toHaveCount(7);
  await expect(page.getByText(/unchecked field/)).toHaveCount(0);
  await press(page, page.getByRole('button', { name: 'Create order' }));
  await expect(page.getByRole('heading', { name: 'MP-58232', level: 1 })).toBeVisible();
  await expect(page.locator('.ws-Address')).toContainText('BS1 4DJ');
});

test('Show follows the order across pages and filtered views', async ({ page }) => {
  await page.goto('/orders');
  await ask(page, 'Re-plan late orders.');
  const change = page.locator('[data-agent-row]').first();
  await expect(change).toBeVisible({ timeout: 15000 });
  await tabTo(page, change);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/page=2/);
  const target = page.locator('[data-agent-target="orders/MP-58153/warehouse"]');
  await expect.poll(() => target.evaluate(el => el.closest('[role=row]')?.contains(document.activeElement))).toBe(true);
  await page.goto('/orders?status=failed');
  await ask(page, 'Re-plan late orders.');
  await expect(change).toBeVisible({ timeout: 15000 });
  await tabTo(page, change);
  await page.keyboard.press('Enter');
  if (page.viewportSize()!.width !== 320) {
    await press(page, page.getByRole('button', { name: 'Show anyway' }));
  }
  await expect(page).toHaveURL(/q=MP-58153/);
  await expect(target).toHaveAttribute('data-agent-state', 'proposed');
});

test('compare dispatch plans without a write', async ({ page }) => {
  await page.goto('/orders?due=late&warehouse=rotterdam');
  await ask(page,'What are my options for MP-58121?');
  const option = page.getByRole('radio', { name: 'Express · Thu' });
  await expect(option).toBeChecked();
  await capture(page, 'express');
  await tabTo(page,option,{ back: true });
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('radio', { name: 'Gdańsk · Fri' })).toBeChecked();
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('main [data-agent-state=preview]')).toHaveCount(0);
  await press(page, page.locator('.able-AgentPreview').getByRole('button',{ name: 'Dismiss', exact: true }));
  await expect(page.getByText('Nothing changed.').first()).toBeVisible();
  await expect(page.locator('main [data-agent-state=changed]')).toHaveCount(0);
});

test('outside caller waits for a decision', async ({ page }) => {
  await page.goto('/orders?due=late&warehouse=rotterdam');
  await press(page, page.getByRole('button', { name: /^Demo:/ }));
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  const review = page.locator('.able-Toast').getByRole('button', { name: 'Review' });
  await expect(review).toBeVisible();
  await capture(page, 'external');
  await page.keyboard.press('F6');
  await press(page,review);
  await expect(page.getByText('Driven from Claude Desktop')).toBeVisible();
  await capture(page, 'attributed');
  await press(page, page.getByRole('button', { name: 'Disconnect' }));
  await expect(page.locator('main [data-agent-state=proposed]')).toHaveCount(0);
});

test('Auto still asks before emailing customers', async ({ page }) => {
  await page.goto('/orders?due=late&warehouse=rotterdam');
  await page.keyboard.press('ControlOrMeta+.');
  const composer = page.getByRole('textbox',{ name: 'Message Assistant' });
  await expect(composer).toBeFocused();
  const mode = page.getByRole('radio',{ name: 'Assist', exact: true });
  if (await mode.isVisible()) {
    await tabTo(page,mode);
    await page.keyboard.press('ArrowRight');
  } else {
    await press(page,page.getByRole('button',{ name: 'Assist', exact: true }));
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
  }
  const dialog = page.getByRole('alertdialog');
  await expect(dialog.getByRole('button',{ name: 'Cancel' })).toBeFocused();
  await capture(page,'auto-confirm');
  await press(page,dialog.getByRole('button',{ name: 'Turn on Auto' }));
  await tabTo(page,composer);
  await page.keyboard.type('Re-plan every late standard order, then tell the customers.');
  await page.keyboard.press('Enter');
  const approve = page.locator('.able-AgentDock').getByRole('button',{ name: 'Approve', exact: true });
  await expect(approve).toBeVisible({ timeout: 15000 });
  // Approve mounts before the dock label finishes fading in. Axe samples
  // its current opacity, so wait for this particular transition to finish.
  const status = page.locator('.able-AgentDock-line > .able-TextMorph[title]');
  await expect(status).toHaveAttribute('title', 'Needs your OK');
  await expect(status.locator('.able-TextMorph-leaving')).toHaveCount(0);
  await expect.poll(() => status.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
  await capture(page,'email');
  await press(page,approve);
  await expect(dialog.getByRole('button',{ name: 'Cancel' })).toBeFocused();
  await expect(dialog).toContainText('Quayside will email the new delivery dates');
  await scan(page,'email-confirm');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(approve).toBeEnabled();
  await tabTo(page,composer);
  await page.keyboard.type('Not yet.');
  await page.keyboard.press('Enter');
  await expect(page.getByText(/No emails were sent/).first()).toBeVisible();
  await expect(page.getByText(/Simulated delivery|The demo emails are ready/)).toHaveCount(0);
});
