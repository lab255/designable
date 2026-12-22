import type { TextureKind, TextureScale } from '../kit/kit';

const pitch = {
  dots: { fine: 12, regular: 16, coarse: 24 },
  grid: { fine: 24, regular: 32, coarse: 48 },
};

export function texturePitch(kind: TextureKind, scale: TextureScale = 'regular'): string {
  return kind === 'grain' ? '192px' : `${pitch[kind][scale]}px`;
}

// Only the alpha channel enters the mask. Spread the middle of the noise
// range so the paper still reads at low ink strengths. The tile clips at
// full alpha, just like the opaque centres of dots and grid intersections.
const grain = '<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192">' +
  '<filter id="n" x="0" y="0" width="100%" height="100%">' +
  '<feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="3" seed="17" stitchTiles="stitch"/>' +
  '<feComponentTransfer><feFuncA type="linear" slope="3" intercept="-1"/></feComponentTransfer>' +
  '</filter><rect width="100%" height="100%" filter="url(#n)"/></svg>';

const masks = {
  dots: 'radial-gradient(circle, black 0.5px, transparent 1px)',
  grid: 'linear-gradient(to right, black 1px, transparent 1px), linear-gradient(to bottom, black 1px, transparent 1px)',
  grain: `url("data:image/svg+xml,${encodeURIComponent(grain)}")`,
};

export function textureMask(kind: TextureKind): string {
  return masks[kind];
}
