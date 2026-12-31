import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { contrastRatio, parseHex, toOklch } from '../engine/color';
import { kits } from '../kit/kit';
import { kitColors } from '../tokens/colors';
import { Avatar, IconTile, LinkCard, ProgressBar, RadarChart } from './index';

/** `color-mix(in oklab, a share, b)` of two opaque colours. */
function mix(a: string, share: number, b: string) {
  const lab = (hex: string) => {
    const { l, c, h } = toOklch(parseHex(hex));
    return [l, c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180)] as const;
  };
  const [p, q] = [lab(a), lab(b)];
  const [L, A, B] = p.map((v, i) => v * share + q[i]! * (1 - share)) as [number, number, number];
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  const gamma = (v: number) => {
    const c = Math.max(0, Math.min(1, v));
    return Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055));
  };
  return {
    r: gamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    g: gamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    b: gamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
    a: 255,
  };
}

describe.each(Object.entries(kits))('hues, %s', (_name, kit) => {
  it('keeps initials and pictures legible on their own tint', () => {
    for (const contrast of ['standard', 'more'] as const)
      for (const scheme of ['light', 'dark'] as const) {
        const colors = kitColors(kit, { contrast });
        const hex = (token: string) => colors[token]![scheme].hex;
        for (const n of [1, 2, 3, 4, 5, 6]) {
          const hue = hex('chart-' + n);
          const where = `${contrast} ${scheme} ${n}`;
          const label = hex('label');
          const ground = hex('group-background');
          expect(contrastRatio(parseHex(label), mix(hue, 0.18, ground)), where + ' avatar').toBeGreaterThanOrEqual(4.5);
          expect(contrastRatio(mix(hue, 0.78, label), mix(hue, 0.14, ground)), where + ' tile').toBeGreaterThanOrEqual(3);
        }
      }
  });
});

it('keeps an avatar without a hue as it was', () => {
  expect(renderToStaticMarkup(<Avatar name="Kai Chen" />)).not.toMatch(/hue|style/);
});

it('hides a tile beside words and names one that stands alone', () => {
  expect(renderToStaticMarkup(<IconTile icon="calendar" />)).toContain('aria-hidden="true"');
  expect(renderToStaticMarkup(<IconTile icon="calendar" label="Bookings" />)).toMatch(/role="img" aria-label="Bookings"/);
});

it('names a link card by its title alone', () => {
  const html = renderToStaticMarkup(<LinkCard href="#a" title="North Pier" description="Open all day" />);
  expect(html.match(/<a /g)).toHaveLength(1);
  expect(html).toMatch(/<a [^>]*>North Pier<span class="able-LinkCard-cover"><\/span><\/a>/);
});

describe('a second amount on a progress bar', () => {
  const text = (html: string) => /aria-valuetext="([^"]*)"/.exec(html)?.[1];
  it('is read after the value, and drawn from it', () => {
    const html = renderToStaticMarkup(<ProgressBar label="Storage" value={40} secondary={{ value: 70, label: '70% reserved' }} />);
    expect(text(html)).toBe('40%, 70% reserved');
    expect(html).toMatch(/able-ProgressBar-secondary" style="inline-size:30%/);
  });
  it('is not drawn when it is no larger', () => {
    const html = renderToStaticMarkup(<ProgressBar label="Storage" value={40} secondary={{ value: 40, label: 'None reserved' }} />);
    expect(html).not.toContain('able-ProgressBar-secondary');
  });
  it('changes nothing without one', () => {
    const html = renderToStaticMarkup(<ProgressBar label="Storage" value={40} />);
    expect(text(html)).toBe('40%');
    expect(html).not.toContain('data-secondary');
  });
});

describe('radar', () => {
  const labels = ['A', 'B', 'C', 'D'];
  const draw = (values: (number | null)[]) => renderToStaticMarkup(<RadarChart title="T" labels={labels} series={[{ name: 'S', values }]} />);
  it('fills a whole shape and leaves a gap open', () => {
    expect(draw([1, 0.5, 0.5, 0])).toContain('able-RadarChart-area');
    const gap = draw([1, 0.5, null, 0]);
    expect(gap).not.toContain('able-RadarChart-area');
    expect(gap.match(/able-RadarChart-mark/g)).toHaveLength(3);
    expect(gap).toContain('No reading');
  });
  it('shows only the list with fewer than three readings', () => {
    const html = draw([1, 0.5, null, null]);
    expect(html).not.toContain('<svg');
    expect(html.match(/<li/g)).toHaveLength(4);
  });
  it('says so when the data does not fit the labels', () => {
    expect(draw([1])).toContain('No chart data available');
  });
});
