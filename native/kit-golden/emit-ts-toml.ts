// Writes `<outdir>/<id>.toml` for every golden kit using the TypeScript
// engine's `toAluminiumToml`, for `kit-golden verify-toml <outdir>` to read
// back with `DesignKit::from_toml`. Built-ins come from the TypeScript
// built-in definitions; the other kits from the golden's kit definitions.
//
//   bun native/kit-golden/emit-ts-toml.ts <outdir>

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { kitFor, loadGolden } from '../../packages/design/src/engine/__golden__/load';
import { toAluminiumToml } from '../../packages/design/src/engine/aluminium';

const outdir = process.argv[2];
if (outdir === undefined) {
  console.error('usage: bun native/kit-golden/emit-ts-toml.ts <outdir>');
  process.exit(2);
}
mkdirSync(outdir, { recursive: true });
const golden = loadGolden();
for (const entry of golden.kits) {
  writeFileSync(join(outdir, `${entry.id}.toml`), toAluminiumToml(kitFor(entry)));
}
console.log(`wrote ${golden.kits.length} TOML kits to ${outdir}`);
