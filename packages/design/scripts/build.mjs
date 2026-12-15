// Builds the package: bundled ESM per entry, type declarations, and CSS.
import { build } from 'esbuild';
import { bundle } from 'lightningcss';
import { execFileSync } from 'node:child_process';
import { mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// Build beside dist and swap at the end, so a failed build (a type error, say)
// never leaves consumers without a package.
const dist = resolve(root, 'dist');
const out = resolve(root, `.dist-${process.pid}`);
process.on('exit', () => rmSync(out, { recursive: true, force: true }));
rmSync(out, { recursive: true, force: true });
mkdirSync(resolve(out, 'themes'), { recursive: true });

const shared = {
  bundle: true,
  format: 'esm',
  target: 'es2022',
  platform: 'neutral',
  outdir: out,
  jsx: 'automatic',
  packages: 'external',
  logLevel: 'warning',
};

// Server-safe entries: no React state, usable in Node, RSC and build scripts.
await build({
  ...shared,
  entryPoints: { index: resolve(root, 'src/index.ts'), aluminium: resolve(root, 'src/engine/aluminium.ts') },
});

// Client entries: marked so React Server Components treat them as a boundary.
await build({
  ...shared,
  entryPoints: {
    react: resolve(root, 'src/react/index.ts'),
    marketing: resolve(root, 'src/marketing/index.ts'),
    machine: resolve(root, 'src/machine/index.ts'),
  },
  splitting: true,
  chunkNames: 'chunks/[name]-[hash]',
  banner: { js: "'use client';" },
});

// Declarations.
execFileSync(
  resolve(root, '../../node_modules/.bin/tsc'),
  ['-p', resolve(root, 'tsconfig.build.json'), '--outDir', resolve(out, 'types')],
  { stdio: 'inherit', cwd: root },
);

// CSS: the component stylesheet, with the house kit's tokens as the fallback
// so components render correctly even with no provider on the page.
const { code } = bundle({ filename: resolve(root, 'src/styles/index.css'), minify: false });
const { kitCss, kits, defaultKit } = await import(pathToFileURL(resolve(out, 'index.js')).href);
const fallback = `@layer able.tokens {\n${kitCss(defaultKit, { selector: ':where(:root)' })}\n}\n`;
writeFileSync(resolve(out, 'styles.css'), `${code}\n${fallback}`);

// One static theme file per dial combination, for apps that never change kit at runtime.
for (const [name, kit] of Object.entries(kits)) {
  writeFileSync(resolve(out, 'themes', `${name}.css`), kitCss(kit, { selector: ':root' }) + '\n');
}

rmSync(dist, { recursive: true, force: true });
renameSync(out, dist);
console.log('built @able.online/design');
