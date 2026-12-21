import type { StorybookConfig } from '@storybook/react-vite';

// A folder of Typable web fonts (TypableSans-latin.woff2 and so on), kept outside
// this repository. Setting it adds the Fonts switch to the toolbar.
const typable = process.env.TYPABLE_FONTS;

const config: StorybookConfig = {
  framework: '@storybook/react-vite',
  stories: ['../src/**/*.mdx', '../src/**/*.stories.@(ts|tsx)'],
  addons: ['@storybook/addon-docs', '@storybook/addon-a11y', '@storybook/addon-vitest'],
  core: { disableTelemetry: true },
  // public/review.html is the review board: every story as a live tile, with pass/flag notes.
  staticDirs: ['./public', ...(typable ? [{ from: typable, to: '/typable' }] : [])],
  viteFinal: (vite) => ({ ...vite, define: { ...vite.define, __TYPABLE_FONTS__: JSON.stringify(Boolean(typable)) } }),
  typescript: { reactDocgen: 'react-docgen' },
};

export default config;
