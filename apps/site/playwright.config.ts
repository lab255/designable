import { defineConfig, type PlaywrightTestConfig } from '@playwright/test';

export interface Dials { language: 'technical' | 'friendly'; scheme: 'light' | 'dark' }

const port = Number(process.env.PORT ?? 3190);
const desktop = { width: 1280, height: 900 };
const journeys = /(evaluate|docs|pages)\.spec/;

// Every journey and every page, in both languages and both schemes. Then the conditions that change the layout or the motion.
const matrix = (['technical', 'friendly'] as const).flatMap((language) =>
  (['light', 'dark'] as const).map((scheme) => ({ name: `${language}-${scheme}`, testMatch: journeys, use: { language, scheme, viewport: desktop } })),
);

const config: PlaywrightTestConfig<Dials> = {
  testDir: './e2e',
  outputDir: './test-results',
  fullyParallel: true,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${port}`,
    language: 'friendly',
    scheme: 'light',
    launchOptions: process.env.ABLE_CHROMIUM ? { executablePath: process.env.ABLE_CHROMIUM } : {},
  },
  webServer: { command: `node_modules/.bin/next start -p ${port}`, url: `http://localhost:${port}`, reuseExistingServer: true },
  projects: [
    ...matrix,
    { name: 'reduced-motion', testMatch: journeys, use: { language: 'friendly', scheme: 'light', viewport: desktop, contextOptions: { reducedMotion: 'reduce' } } },
    { name: 'narrow-320', testMatch: journeys, use: { language: 'technical', scheme: 'light', viewport: { width: 320, height: 640 } } },
    { name: 'site', testIgnore: journeys, use: { viewport: desktop } },
  ],
};

export default defineConfig<Dials>(config);
