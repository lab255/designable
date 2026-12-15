import { expect, expectAccessible, pages, test } from './support';

for (const path of pages) {
  test(`${path} is accessible and sound`, async ({ page, open }) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error' && !message.text().includes('404')) problems.push(message.text());
    });
    await open(path);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    for (const role of ['banner', 'main', 'contentinfo'] as const) await expect(page.getByRole(role)).toHaveCount(1);
    await expect(page).toHaveTitle(/Tarnwell/);

    const facts = await page.evaluate(() => {
      const ids = [...document.querySelectorAll('[id]')].map((el) => el.id);
      const levels = [...document.querySelectorAll('main :is(h1, h2, h3, h4)')].map((el) => Number(el.tagName[1]));
      return {
        overflow: document.documentElement.scrollWidth - innerWidth,
        repeated: ids.filter((id, i) => ids.indexOf(id) !== i),
        skipped: levels.some((level, i) => level - (levels[i - 1] ?? 0) > 1),
      };
    });
    expect(facts).toEqual({ overflow: 0, repeated: [], skipped: false });
    await expectAccessible(page);
    expect(problems).toEqual([]);
  });
}
