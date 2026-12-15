import AxeBuilder from '@axe-core/playwright';
import { expect, test as base, type Locator, type Page } from '@playwright/test';
import type { Dials } from '../playwright.config';

export const pages = ['/', '/product', '/pricing', '/docs', '/docs/first-tag', '/docs/alerts', '/docs/records', '/docs/calibration', '/docs/readings-api', '/changelog', '/contact', '/sign-in', '/privacy', '/no-such-page'];

interface Fixtures extends Dials {
  /** Opens a path with the project's dials in the address; after that they persist. */
  open: (path: string) => Promise<void>;
}

export const test = base.extend<Fixtures>({
  language: ['friendly', { option: true }],
  scheme: ['light', { option: true }],
  open: async ({ page, language, scheme }, use) => {
    await use(async (path) => {
      await page.goto(`${path}?language=${language}&scheme=${scheme}`);
      await expect(page.locator('html')).toHaveAttribute('data-able-language', language);
    });
  },
});

export { expect };

/** Reads the page to the end, so everything that arrives on scroll has arrived, and comes back. */
export async function readThrough(page: Page) {
  await page.evaluate(async () => {
    const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
    for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight * 0.6) {
      scrollTo({ top: y, behavior: 'instant' });
      await pause(60);
    }
    await pause(900);
    scrollTo({ top: 0, behavior: 'instant' });
    await pause(100);
  });
}

export async function expectAccessible(page: Page) {
  await readThrough(page);
  // React Aria announces a pending button through an image that names itself after the button, and leaves it behind for a moment.
  const { violations } = await new AxeBuilder({ page }).exclude('[data-live-announcer]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target.join(' ')} ${n.any[0]?.message ?? ''}`).join(' | ')}`)).toEqual([]);
}

/** Presses Tab until the target has focus: proof that it can be reached, and from where. */
export async function tabTo(page: Page, target: Locator, most = 60) {
  for (let i = 0; i < most; i += 1) {
    await page.keyboard.press('Tab');
    if (await target.evaluate((el) => el === document.activeElement || (el.contains(document.activeElement) && el !== document.body), undefined, { timeout: 5000 })) return;
  }
  throw new Error(`Not reached in ${most} tabs: ${target}`);
}

/** Follows a main-navigation link by keyboard, through the menu when the bar has no room for it. */
export async function navigate(page: Page, name: string) {
  const menu = page.getByRole('button', { name: 'Menu', exact: true });
  if (await menu.isVisible()) {
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await menu.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Menu' });
    await expect(dialog).toBeVisible();
    await tabTo(page, dialog.getByRole('link', { name, exact: true }));
    await page.keyboard.press('Enter');
    await expect(dialog).toBeHidden();
  } else {
    const link = page.getByRole('banner').getByRole('link', { name, exact: true });
    await page.keyboard.press('Home');
    await page.reload();
    await tabTo(page, link, 12);
    await page.keyboard.press('Enter');
  }
}

/** After a client-side page change the new content has focus, so the next Tab starts there. */
export async function expectArrived(page: Page, path: RegExp, heading: string | RegExp) {
  await expect(page).toHaveURL(path);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
  await expect(page.getByRole('main')).toBeFocused();
}
