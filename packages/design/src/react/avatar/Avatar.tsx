'use client';

import { useState, type ComponentPropsWithRef } from 'react';
import { cx, type Size } from '../shared';

export interface AvatarProps extends Omit<ComponentPropsWithRef<'span'>, 'children'> {
  name: string;
  src?: string;
  initials?: string;
  size?: Size;
  /** Hide from screen readers when the name is already printed next to it. */
  decorative?: boolean;
}

function monogram(name: string) {
  const words = name.trim().split(/\s+/);
  const first = (word: string) => Array.from(word)[0] ?? '';
  return (first(words[0]!) + (words.length > 1 ? first(words.at(-1)!) : '')).toUpperCase();
}

/** A portrait that retains its size and readable initials while the picture loads or if it fails. */
export function Avatar({ name, src, initials, size = 'regular', decorative, className, ...rest }: AvatarProps) {
  const [loaded, setLoaded] = useState<string>();
  return (
    <span role={decorative ? undefined : 'img'} aria-label={decorative ? undefined : name} aria-hidden={decorative}
      {...rest} className={cx('able-Avatar', className)} data-size={size}>
      {(!src || loaded !== src) && (initials ?? monogram(name))}
      {src && <img key={src} alt="" src={src} hidden={loaded !== src} onLoad={() => setLoaded(src)}
        onError={() => setLoaded(undefined)} />}
    </span>
  );
}
