import { defineConfig } from '@playwright/test';

const port = Number(process.env.TAILWIND_PORT ?? 3400);

export default defineConfig({
  testDir: 'e2e',
  outputDir: '../../.cache/tailwind-e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    viewport: { width: 1280, height: 900 },
    contextOptions: { reducedMotion: 'reduce' },
    launchOptions: process.env.ABLE_CHROMIUM ? { executablePath: process.env.ABLE_CHROMIUM } : {},
    screenshot: 'only-on-failure',
  },
  webServer: { command: `node_modules/.bin/vite preview --port ${port} --strictPort`, url: `http://localhost:${port}/index.html`, reuseExistingServer: true },
});
