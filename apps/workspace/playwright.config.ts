import { defineConfig } from '@playwright/test';

/** Each look and scheme runs every test; the last project repeats them at 320 px wide. */
export interface Look { language: 'technical' | 'friendly'; scheme: 'light' | 'dark' }
const looks: Look[] = [
  { language: 'technical', scheme: 'light' }, { language: 'technical', scheme: 'dark' }, { language: 'friendly', scheme: 'light' }, { language: 'friendly', scheme: 'dark' },
];
// WORKSPACE_PORT points the tests at a preview that is already running.
const port = Number(process.env.WORKSPACE_PORT ?? 3300);

export default defineConfig<{ look: Look }>({
  testDir: 'e2e',
  outputDir: '../../.cache/workspace-e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 45_000,
  expect: { timeout: 7_000 },
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    viewport: { width: 1440, height: 900 },
    contextOptions: { reducedMotion: 'reduce' },
    launchOptions: process.env.ABLE_CHROMIUM ? { executablePath: process.env.ABLE_CHROMIUM } : {},
    screenshot: 'only-on-failure',
  },
  webServer: { command: `node_modules/.bin/vite preview --port ${port} --strictPort`, url: `http://localhost:${port}`, reuseExistingServer: true },
  projects: [
    ...looks.map((look) => ({ name: `${look.language}-${look.scheme}`, use: { look } })),
    { name: 'phone-320', use: { look: looks[0], viewport: { width: 320, height: 640 } } },
  ],
});
