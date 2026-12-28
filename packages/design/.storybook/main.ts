import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import type { StorybookConfig } from '@storybook/react-vite';

// The Able Type web fonts come from the @able.online/type package (a dev
// dependency); Storybook serves its woff2 folder at /able-type for the Fonts switch.
const ableType = join(dirname(createRequire(import.meta.url).resolve('@able.online/type/package.json')), 'fonts', 'woff2');

const config: StorybookConfig = {
  framework: '@storybook/react-vite',
  stories: ['../src/**/*.mdx', '../src/**/*.stories.@(ts|tsx)'],
  addons: ['@storybook/addon-docs', '@storybook/addon-a11y', '@storybook/addon-vitest'],
  core: { disableTelemetry: true },
  // public/review.html is the review board: every story as a live tile, with pass/flag notes.
  staticDirs: ['./public', { from: ableType, to: '/able-type' }],
  typescript: { reactDocgen: 'react-docgen' },
};

export default config;
