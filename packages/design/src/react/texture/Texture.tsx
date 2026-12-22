'use client';

import type { ComponentPropsWithRef } from 'react';
import type { TextureKind } from '../../kit/kit';
import { textureMask, texturePitch } from '../../styles/texture';
import { useKit } from '../provider/DesignProvider';
import { cx } from '../shared';

export interface TextureProps extends Omit<ComponentPropsWithRef<'span'>, 'children'> {
  /**
   * Match the solid background of the parent. Sets `--able-texture-ground`
   * there so controls use the same colour under their translucent fills.
   * Outside a Section the backing defaults to the window.
   */
  ground?: 'window' | 'group';
  /** Replace the pattern here, retaining the kit's scale and ink. */
  kind?: TextureKind;
  /** Keep the pattern strongest at the top and let it dissolve below. */
  fade?: 'none' | 'top';
}

/**
 * A decorative layer for a host's own ground. Give the parent a solid
 * window or group background, relative positioning and isolation: isolate.
 * Use one layer per ground. A kit without a texture leaves it flat.
 */
export function Texture({ kind, ground, fade = 'none', className, style, ...rest }: TextureProps) {
  const kit = useKit();
  const texture = kit.web.texture;
  if (!texture || kit.purpose === 'machine' || kit.contrast === 'high') return null;
  const layer = kind && kind !== texture.kind ? {
    ...style,
    '--able-texture-mask': textureMask(kind),
    '--able-texture-pitch': texturePitch(kind, texture.scale),
  } : style;
  return (
    <span
      {...rest}
      aria-hidden="true"
      inert
      className={cx('able-Texture', className)}
      data-kind={kind ?? texture.kind}
      data-ground={ground}
      data-fade={fade}
      style={layer}
    />
  );
}
