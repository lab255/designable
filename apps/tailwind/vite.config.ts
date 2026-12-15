import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const root = import.meta.dirname;

// One HTML page per import order or scenario: the order in which stylesheets
// load is the thing under test, so pages cannot share a bundle of CSS.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      input: readdirSync(root).filter((name) => name.endsWith('.html')).map((name) => resolve(root, name)),
    },
  },
});
