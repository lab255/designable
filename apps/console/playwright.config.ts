import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  outputDir: '../../.cache/console-tests',
  timeout: 90000,
  workers: 2,
  fullyParallel: true,
  use: {
    baseURL: 'http://127.0.0.1:4397',
    launchOptions: { executablePath: process.env.ABLE_CHROMIUM },
    viewport: { width: 1280, height: 800 },
  },
  webServer: {
    command: 'bun run build && node_modules/.bin/vite preview --host 127.0.0.1 --port 4397 --strictPort',
    url: 'http://127.0.0.1:4397',
  },
});
