import { expect, test, type Page } from '@playwright/test';

// Swap the sheet on the same DOM, including open portals. Keep pointer,
// keyboard focus and every measured position identical between the reads.
async function compare(page: Page) {
  const differences = await page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    const component = document.querySelector<HTMLStyleElement>('#component')!;
    const reference = document.querySelector<HTMLStyleElement>('#reference')!;
    function read() {
      const values: Record<string, string> = {};
      document.querySelectorAll('body *').forEach((node, i) => {
        for (const pseudo of [null, '::before', '::after']) {
          const style = getComputedStyle(node, pseudo);
          if (pseudo && style.content === 'none') continue;
          for (const property of style) {
            if (property.startsWith('--')) continue;
            values[`${i} ${node.getAttribute('class') ?? node.tagName}${pseudo ?? ''} ${property}`] = style.getPropertyValue(property);
          }
        }
      });
      return values;
    }
    const subset = read();
    component.disabled = true;
    reference.disabled = false;
    const full = read();
    reference.disabled = true;
    component.disabled = false;
    return Object.keys({ ...full, ...subset }).filter(key => full[key] !== subset[key]).slice(0, 20)
      .map(key => `${key}: ${subset[key]} vs ${full[key]}`);
  });
  expect(differences).toEqual([]);
}

for (const scheme of ['light', 'dark']) {
  for (const name of ['button', 'toggle', 'switch', 'select', 'menu', 'dialog']) {
    test(`${name}.css matches react.css in ${scheme}`, async ({ page }) => {
      await page.goto(`/components.html?name=${name}&${scheme}`);
      await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important; }' });
      const trigger = name === 'switch' ? page.getByRole('switch').first() : page.locator('#root button').first();
      const target = name === 'switch' ? page.locator('.able-Switch-button').first() : trigger;
      await expect(trigger).toBeVisible();
      await compare(page);
      await page.keyboard.press('Tab');
      await expect(trigger).toBeFocused();
      await compare(page);
      await target.hover();
      await compare(page);
      await page.mouse.down();
      await compare(page);
      await page.mouse.up();
      const role = name === 'select' ? 'listbox' : name === 'menu' || name === 'dialog' ? name : null;
      if (role) {
        await expect(page.getByRole(role)).toBeVisible();
        if (role !== 'dialog') await page.getByRole(role === 'menu' ? 'menuitemradio' : 'option').first().hover();
      }
      await compare(page);
    });
  }
}
