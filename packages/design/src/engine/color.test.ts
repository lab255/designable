import { describe, expect, it } from 'vitest';

import {
  composite,
  contrastRatio,
  ensureContrast,
  formatHex,
  luminance,
  normalizeHex,
  oklch,
  parseHex,
  rgb,
  rgba,
  shortestF32,
  toOklch,
  toRgba,
  tryParseHex,
  withAlpha,
  withL,
} from './color';

// The unit tests of Aluminium's color_space.rs, ported.
describe('colour space', () => {
  it('sRGB round-trips through OKLCH', () => {
    for (const c of [
      rgb(0, 0, 0),
      rgb(255, 255, 255),
      rgb(58, 90, 216),
      rgb(255, 59, 48),
      rgb(0, 120, 212),
      rgb(17, 200, 99),
    ]) {
      expect(toRgba(toOklch(c))).toEqual(c);
    }
  });

  it('round-trips a lattice of sRGB colours', () => {
    for (let r = 0; r <= 255; r += 51) {
      for (let g = 0; g <= 255; g += 51) {
        for (let b = 0; b <= 255; b += 51) {
          expect(toRgba(toOklch(rgb(r, g, b)))).toEqual(rgb(r, g, b));
        }
      }
    }
  });

  it('matches known OKLCH values', () => {
    const white = toOklch(rgb(255, 255, 255));
    expect(Math.abs(white.l - 1.0)).toBeLessThan(1e-4);
    expect(white.c).toBeLessThan(1e-4);
    // Pure sRGB red is L 0.628, C 0.258, h 29.2 in OKLCH.
    const red = toOklch(rgb(255, 0, 0));
    expect(Math.abs(red.l - 0.628)).toBeLessThan(1e-3);
    expect(Math.abs(red.c - 0.258)).toBeLessThan(1e-3);
    expect(Math.abs(red.h - 29.2)).toBeLessThan(0.2);
  });

  it('keeps lightness and hue when fitting an out-of-gamut colour', () => {
    const wild = oklch(0.6, 0.9, 140.0);
    const fitted = toOklch(toRgba(wild));
    expect(Math.abs(fitted.l - 0.6)).toBeLessThan(0.01);
    expect(Math.abs(fitted.h - 140.0)).toBeLessThan(2.0);
    expect(fitted.c).toBeLessThan(0.9);
  });

  it('normalises OKLCH like Oklch::new', () => {
    expect(oklch(2, -1, -30)).toEqual({ l: 1, c: 0, h: 330 });
    expect(oklch(Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY)).toEqual({
      l: 0,
      c: 0,
      h: 0,
    });
    expect(oklch(0.5, 0.1, 721.5).h).toBeCloseTo(1.5, 10);
  });

  it('matches WCAG reference contrast values', () => {
    const black = rgb(0, 0, 0);
    const white = rgb(255, 255, 255);
    expect(Math.abs(contrastRatio(black, white) - 21.0)).toBeLessThan(1e-9);
    expect(Math.abs(contrastRatio(white, white) - 1.0)).toBeLessThan(1e-9);
    // #767676 on white is the classic 4.54:1.
    expect(Math.abs(contrastRatio(rgb(0x76, 0x76, 0x76), white) - 4.54)).toBeLessThan(0.01);
  });

  it('ensureContrast reaches the minimum or the end', () => {
    const pale = toOklch(rgb(160, 190, 255));
    const white = rgb(255, 255, 255);
    const fixed = ensureContrast(pale, white, 4.5);
    expect(contrastRatio(fixed, white)).toBeGreaterThanOrEqual(4.5);
    // Unreachable: 30:1 is beyond black on white, so black comes back.
    expect(luminance(ensureContrast(pale, white, 30.0))).toBe(luminance(toRgba(withL(pale, 0.0))));
  });

  it('never throws on non-finite input', () => {
    const c = oklch(Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY);
    expect(() => toRgba(c)).not.toThrow();
    expect(() => ensureContrast(c, rgb(10, 10, 10), Number.NaN)).not.toThrow();
    expect(withAlpha(rgb(1, 2, 3), Number.NaN)).toEqual(rgba(1, 2, 3, 0));
  });

  it('composites straight alpha over an opaque background', () => {
    expect(composite(rgba(0, 0, 0, 128), rgb(255, 255, 255))).toEqual(rgb(127, 127, 127));
    expect(composite(rgb(10, 20, 30), rgb(255, 255, 255))).toEqual(rgb(10, 20, 30));
    expect(composite(rgba(10, 20, 30, 0), rgb(1, 2, 3))).toEqual(rgb(1, 2, 3));
  });

  it('withAlpha rounds to 8 bits', () => {
    expect(withAlpha(rgb(1, 2, 3), 0.5).a).toBe(128);
    expect(withAlpha(rgb(1, 2, 3), 2).a).toBe(255);
    expect(withAlpha(rgb(1, 2, 3), -1).a).toBe(0);
  });
});

describe('hex', () => {
  it('parses #RRGGBB and #RRGGBBAA', () => {
    expect(parseHex('#E8590C')).toEqual(rgb(0xe8, 0x59, 0x0c));
    expect(parseHex('  #e8590c80 ')).toEqual(rgba(0xe8, 0x59, 0x0c, 0x80));
  });

  it('rejects what Aluminium rejects', () => {
    for (const bad of ['blue', '#12345', '#GGGGGG', 'E8590C', '#E8590C0', '', '#é8590']) {
      expect(tryParseHex(bad)).toBeNull();
      expect(() => parseHex(bad)).toThrow();
    }
  });

  it('formats upper case, with alpha only when translucent', () => {
    expect(formatHex(rgb(58, 90, 216))).toBe('#3A5AD8');
    expect(formatHex(rgba(0, 0, 0, 26))).toBe('#0000001A');
    expect(normalizeHex('#3a5ad8ff')).toBe('#3A5AD8');
  });
});

describe('shortestF32', () => {
  it('writes an f32 as its shortest decimal', () => {
    expect(shortestF32(0.012)).toBe(0.012);
    expect(shortestF32(Math.fround(1.3))).toBe(1.3);
    expect(shortestF32(1.2999999523162842)).toBe(1.3);
    expect(shortestF32(30)).toBe(30);
    expect(shortestF32(-4.5)).toBe(-4.5);
    expect(shortestF32(1 / 3)).toBe(0.33333334);
    expect(Number.isNaN(shortestF32(Number.NaN))).toBe(true);
  });

  it('reads back as the same f32', () => {
    for (const x of [0.1, 0.85, 1.15, 1.137, 13.7, 721.5, 0.007, 1e-7, 123456.79]) {
      expect(Math.fround(shortestF32(x))).toBe(Math.fround(x));
    }
  });
});
