import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const shoot = fileURLToPath(new URL('../shoot.mjs', import.meta.url));

test('shoot rejects missing, non-numeric, non-positive and infinite scales', () => {
  for (const value of [[], ['dots'], ['0'], ['-1'], ['Infinity']]) {
    const result = spawnSync(process.execPath, [shoot, '--scale', ...value], { encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /--scale must be a positive finite number/);
  }
});

test('shoot applies a positive fractional scale to the PNG dimensions', () => {
  const root = mkdtempSync(join(tmpdir(), 'able-shoot-'));
  try {
    writeFileSync(join(root, 'iframe.html'), '<main>Test</main>');
    const result = spawnSync(process.execPath, [
      shoot, '--static', root, '--out', root, '--size', '120x80', '--scale', '1.5', 'sample',
    ], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    const png = readFileSync(join(root, 'sample.png'));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [180, 120]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
