import { readdirSync, readFileSync } from 'node:fs';
import { join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { textureMask, texturePitch } from '../../styles/texture';

it('reserves texture tokens and layers for page grounds', () => {
  const root = fileURLToPath(new URL('../..', import.meta.url));
  const grounds = [
    'styles/base.css', 'styles/texture.css', 'react/texture/Texture.css',
    'marketing/section/Section.css', 'marketing/hero/Hero.css', 'marketing/cta/CTA.css',
  ].map(path => normalize(path));
  const readers = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter(path => {
    if (!path.endsWith('.css')) return false;
    const css = readFileSync(join(root, path), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    return /--able-(?:color-)?texture-|able-Texture\b|data-able-texture\b/.test(css);
  });
  expect(readers).toContain(normalize('styles/texture.css'));
  expect(readers.filter(path => !grounds.includes(path))).toEqual([]);
});

it('keeps the grid at twice the dot pitch and the noise tile fixed and stitched', () => {
  for (const scale of ['fine', 'regular', 'coarse'] as const) {
    expect(texturePitch('grid', scale)).toBe(`${2 * parseFloat(texturePitch('dots', scale))}px`);
    expect(texturePitch('grain', scale)).toBe('192px');
  }
  expect(decodeURIComponent(textureMask('grain'))).toContain('seed="17" stitchTiles="stitch"');
});
