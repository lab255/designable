// Builds small Next.js pages with webpack and checks that controls a page
// doesn't use are left out. Reads packages/design/dist, so build that first.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { gzipSync } from 'node:zlib';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

// The controls are in two chunks of the package, and webpack skips a chunk that
// a page imports nothing from. Button is in one and Link in the other, so the
// second page covers the controls that the first can't.
// `limit` is in KB, gzipped. The pages were 19.6 and 26.9 when this was written,
// and the smallest control that webpack kept added 3.7.
const pages = [
  { names: ['Badge', 'Button'], jsx: '<Badge>New</Badge><Button>Save</Button>', classes: ['Button'], limit: 22 },
  { names: ['Badge', 'Button', 'Link'], jsx: '<Badge>New</Badge><Button>Save</Button><Link href="/">Home</Link>', classes: ['Button', 'Link'], limit: 29 },
];

/** Builds a page and returns the scripts it adds to an empty one. */
async function build({ names, jsx }) {
  // Inside apps/site, so next, react and the package resolve as they do there.
  // One build for each page: webpack keeps what any page in a build uses.
  const dir = mkdtempSync(resolve(root, 'apps/site/.bundle-'));
  try {
    const files = {
      'package.json': '{ "private": true, "type": "module" }',
      'next.config.mjs': `export default { outputFileTracingRoot: ${JSON.stringify(root)} };`,
      'app/layout.jsx': 'export default ({ children }) => <html lang="en"><body>{children}</body></html>;',
      'app/page.jsx': `import { ${names.join(', ')} } from '@able.online/design/react';\nexport default () => <>${jsx}</>;`,
      'app/empty/page.jsx': 'export default () => <p>Empty</p>;',
    };
    for (const [name, source] of Object.entries(files)) {
      mkdirSync(dirname(resolve(dir, name)), { recursive: true });
      writeFileSync(resolve(dir, name), source);
    }
    const next = resolve(root, 'apps/site/node_modules/next/dist/bin/next');
    await promisify(execFile)(process.execPath, [next, 'build', '--webpack'], {
      cwd: dir, env: { ...process.env, NODE_ENV: 'production', NEXT_TELEMETRY_DISABLED: '1' },
    }).catch(error => { throw new Error(`next build failed\n${error.stdout}\n${error.stderr}`); });
    const scripts = (page) => {
      const html = readFileSync(resolve(dir, '.next/server/app', `${page}.html`), 'utf8');
      return new Set([...html.matchAll(/\/_next\/(static\/[^"\\]+\.js)/g)].map(([, path]) => path));
    };
    const shared = scripts('empty');
    return [...scripts('index')].filter(path => !shared.has(path))
      .map(path => readFileSync(resolve(dir, '.next', path), 'utf8'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe('webpack leaves out form controls', { concurrency: true }, () => {
  for (const page of pages) {
    const label = page.names.join(', ');
    test(`a page with only ${label}`, async () => {
      const scripts = await build(page);
      const code = scripts.join('\n');
      const size = scripts.reduce((sum, script) => sum + gzipSync(script).length, 0) / 1024;
      console.log(`${label}: ${size.toFixed(1)} KB gzip`);
      assert.match(code, /able-Badge/, 'the page has to contain the library');
      // React Aria's components carry a default class, which shows what was kept.
      const kept = [...new Set(Array.from(code.matchAll(/react-aria-([A-Z]\w*)/g), ([, name]) => name))].sort();
      assert.deepEqual(kept, page.classes, 'React Aria components in the page');
      // Its hooks and state carry none, so the size has to hold as well.
      assert.ok(size <= page.limit, `${size.toFixed(1)} KB gzip (limit ${page.limit}): webpack kept something the page doesn't use`);
    });
  }
});
