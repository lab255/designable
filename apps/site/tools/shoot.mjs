#!/usr/bin/env node
// Screenshots the running site: node tools/shoot.mjs --out <dir> [--lang technical,friendly] [--scheme light,dark]
//   [--size 1280x900,390x844] [--motion] [--at 0,600,1200] <path>...
// Without --at the whole page is captured, settled (reduced motion). With --at, the viewport at each scroll offset.
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const opt = { out: '../../.cache/site-shots', lang: 'technical,friendly', scheme: 'light,dark', size: '1280x900', at: '', slice: '1700', base: `http://localhost:${process.env.PORT ?? 3100}`, paths: [] };
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i += 1) args[i].startsWith('--') ? (opt[args[i].slice(2)] = args[++i]) : opt.paths.push(args[i]);
mkdirSync(opt.out, { recursive: true });
const browser = await chromium.launch(process.env.ABLE_CHROMIUM ? { executablePath: process.env.ABLE_CHROMIUM } : {});
for (const size of opt.size.split(',')) {
  const [width, height] = size.split('x').map(Number);
  for (const language of opt.lang.split(',')) for (const scheme of opt.scheme.split(',')) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: opt.at ? 'no-preference' : 'reduce' });
    page.on('pageerror', (e) => console.log('ERROR', e.message));
    page.on('console', (m) => m.type() === 'error' && console.log('CONSOLE', m.text().slice(0, 300)));
    for (const path of opt.paths) {
      await page.goto(`${opt.base}${path}?language=${language}&scheme=${scheme}`, { waitUntil: 'networkidle' });
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (wide > 0) console.log(`OVERFLOW ${path} ${size} ${language} by ${wide}`);
      const name = `${opt.out}/${path.replace(/\W+/g, '_').slice(1) || 'home'}-${width}-${language}-${scheme}`;
      if (!opt.at) {
        const whole = await page.evaluate(() => document.documentElement.scrollHeight);
        const step = Number(opt.slice);
        for (let y = 0, n = 0; y < whole; y += step, n += 1) {
          await page.screenshot({ path: `${name}-${n}.png`, fullPage: true, clip: { x: 0, y, width, height: Math.min(step, whole - y) } });
        }
      }
      else for (const at of opt.at.split(',')) {
        await page.evaluate((y) => scrollTo({ top: Number(y), behavior: 'instant' }), at);
        await page.waitForTimeout(900);
        await page.screenshot({ path: `${name}-at${at}.png` });
      }
    }
    await page.close();
  }
}
await browser.close();
