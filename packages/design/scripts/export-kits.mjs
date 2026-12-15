// Writes the six dial kits (language × purpose) as Aluminium kit TOML, for
// native apps to load with `DesignKit::from_toml`:
//
//   native/kits/<language>-<purpose>.kit.toml
//
// Run with bun, which imports the TypeScript source directly:
//
//   bun packages/design/scripts/export-kits.mjs            write the files
//   bun packages/design/scripts/export-kits.mjs --check    fail if any file is stale
//
// Each file is exactly `toAluminiumToml(kit)`, which is byte-for-byte what
// Aluminium's `DesignKit::to_toml` writes for the same kit, so a native check
// can compare them (native/aluminium-sample does). The files are generated:
// change the kit in src/kit/kit.ts and run this again; do not edit them.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { toAluminiumToml } from '../src/engine/aluminium.ts';
import { kits } from '../src/kit/kit.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const outdir = resolve(root, 'native/kits');
const check = process.argv.includes('--check');

function current(file) {
  try {
    return readFileSync(file, 'utf8');
  } catch {
    return null;
  }
}

if (!check) mkdirSync(outdir, { recursive: true });

const stale = [];
for (const [id, kit] of Object.entries(kits)) {
  const file = resolve(outdir, `${id}.kit.toml`);
  const text = toAluminiumToml(kit);
  if (check) {
    if (current(file) !== text) stale.push(relative(root, file));
    continue;
  }
  writeFileSync(file, text);
  console.log(`wrote ${relative(root, file)}`);
}

if (check) {
  if (stale.length > 0) {
    console.error(`stale: ${stale.join(', ')}\nrun: bun packages/design/scripts/export-kits.mjs`);
    process.exit(1);
  }
  console.log(`${Object.keys(kits).length} kits up to date in ${relative(root, outdir)}`);
}
