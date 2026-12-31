'use client';

import { useState, type ComponentPropsWithRef, type CSSProperties } from 'react';
import { cx, hueColor, type Hue, type Size } from '../shared';

export interface AvatarProps extends Omit<ComponentPropsWithRef<'span'>, 'children'> {
  name: string;
  src?: string;
  initials?: string;
  size?: Size;
  /** Tints the initials' disc, to tell people apart in a short list. The initials stay the label colour. */
  hue?: Hue;
  /** Hide from screen readers when the name is already printed next to it. */
  decorative?: boolean;
}

function monogram(name: string) {
  const words = name.trim().split(/\s+/);
  const first = (word: string) => Array.from(word)[0] ?? '';
  return (first(words[0]!) + (words.length > 1 ? first(words.at(-1)!) : '')).toUpperCase();
}

/**
 * A portrait that retains its size and readable initials while the picture
 * loads or if it fails. The initials are centred on their capitals, so they
 * sit in the middle of the circle at any size and in any font.
 */
export function Avatar({ name, src, initials, size = 'regular', decorative, hue, className, style, ...rest }: AvatarProps) {
  const [loaded, setLoaded] = useState<string>();
  return (
    <span role={decorative ? undefined : 'img'} aria-label={decorative ? undefined : name} aria-hidden={decorative}
      {...rest} className={cx('able-Avatar', className)} data-size={size} data-hue={hue}
      style={hue ? { '--able-_hue': hueColor(hue), ...style } as CSSProperties : style}>
      {(!src || loaded !== src) && <span className="able-Avatar-initials">{initials ?? monogram(name)}</span>}
      {src && <img key={src} alt="" src={src} hidden={loaded !== src} onLoad={() => setLoaded(src)}
        onError={() => setLoaded(undefined)} />}
    </span>
  );
}
