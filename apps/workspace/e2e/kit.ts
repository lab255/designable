import AxeBuilder from '@axe-core/playwright';
import { expect, test as base, type Locator, type Page } from '@playwright/test';
import type { Look } from '../playwright.config';

/** Opens the app in the project's look, and fails on any uncaught error. */
export const test = base.extend<{ look: Look }>({
  look: [{ language: 'technical', scheme: 'light' }, { option: true }],
  page: async ({ page, look }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error' && !/ERR_INTERNET|Failed to load resource/.test(m.text())) errors.push(m.text()); });
    await page.addInitScript((prefs) => {
      if (!localStorage.getItem('quayside.prefs')) localStorage.setItem('quayside.prefs', JSON.stringify(prefs));
    }, { ...look, density: 'auto' });
    await use(page);
    expect(errors, 'no errors in the console').toEqual([]);
  },
});
export { expect };

/**
 * Axe at WCAG 2.2 AA, plus the reflow rule: no sideways scrolling of the page.
 * React Aria's live announcer is left out: it announces a pending button by id, and keeps
 * that empty entry for a few seconds after the button has gone.
 */
export async function scan(page: Page, where: string) {
  const { violations } = await new AxeBuilder({ page }).exclude('[data-live-announcer]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect.soft(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => `${n.html.slice(0, 260)} — ${n.failureSummary?.split('\n').slice(1, 2).join('')}`).join(' | ')}`), where).toEqual([]);
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect.soft(over, `${where} does not scroll sideways`).toBeLessThanOrEqual(0);
}

/** Waits for the page's placeholders to give way, so a scan sees the page and not its outline. */
export async function settled(page: Page) {
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('.ws-TableSkeleton, .ws-PanelSkeleton')).toHaveCount(0);
}

/** Presses Tab, as a person would, until the target has focus. Fails if it cannot be reached. */
export async function tabTo(page: Page, target: Locator, { back = false, limit = 90 } = {}) {
  await expect(target).toBeVisible();
  for (let i = 0; i <= limit; i += 1) {
    if (await target.evaluate((el) => el === document.activeElement || (el.contains(document.activeElement) && el.matches('[role=grid]')))) return;
    await page.keyboard.press(back ? 'Shift+Tab' : 'Tab');
  }
  const at = await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 160));
  throw new Error(`Tab never reached ${target}. Focus is on ${at}`);
}

/** ⌘K, type, Enter. */
export async function go(page: Page, text: string) {
  await page.keyboard.press('ControlOrMeta+k');
  await expect(page.getByRole('searchbox', { name: 'Search commands' })).toBeFocused();
  await page.keyboard.type(text);
  await expect(page.getByRole('menuitem').first()).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
}

/** Reaches the newest notification with F6, then its action. */
export async function undo(page: Page) {
  const button = page.getByRole('button', { name: 'Undo', exact: true }).and(page.locator('.able-Toast *'));
  await expect(button).toBeVisible();
  await page.keyboard.press('F6');
  await tabTo(page, button, { limit: 12 });
  await page.keyboard.press('Enter');
}
