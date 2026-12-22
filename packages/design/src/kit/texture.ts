import type { WebKit } from './kit';

/** JSON kits must carry a concrete pattern with its defaults already applied. */
export function validateTexture(texture: WebKit['texture']): void {
  if (texture === undefined) return;
  if (!texture || !['dots', 'grid', 'grain'].includes(texture.kind)) {
    throw new RangeError('Expected dots, grid or grain for texture.kind');
  }
  if (!['fine', 'regular', 'coarse'].includes(texture.scale)) {
    throw new RangeError('Expected fine, regular or coarse for texture.scale');
  }
  if (!['subtle', 'regular', 'strong'].includes(texture.intensity)) {
    throw new RangeError('Expected subtle, regular or strong for texture.intensity');
  }
  if (typeof texture.page !== 'boolean') throw new RangeError('Expected a boolean for texture.page');
}
