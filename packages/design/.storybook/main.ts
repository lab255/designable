import type { StorybookConfig } from '@storybook/react-vite';

const config: StorybookConfig = {
  framework: '@storybook/react-vite',
  stories: ['../src/**/*.mdx', '../src/**/*.stories.@(ts|tsx)'],
  addons: ['@storybook/addon-docs', '@storybook/addon-a11y', '@storybook/addon-vitest'],
  core: { disableTelemetry: true },
  // public/review.html is the review board: every story as a live tile, with pass/flag notes.
  staticDirs: ['./public'],
  typescript: { reactDocgen: 'react-docgen' },
};

export default config;
