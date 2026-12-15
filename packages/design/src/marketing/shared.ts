'use client';

import { useCallback, type ComponentPropsWithRef, type CSSProperties, type ElementType, type ReactNode, type Ref, type RefCallback } from 'react';

/** Own props, an `as` element, and whatever that element accepts. */
export type Polymorphic<T extends ElementType, Own> = Own & { as?: T } & Omit<ComponentPropsWithRef<T>, keyof Own | 'as'>;

/** How a polymorphic component sees its own props once inside. */
export type Loose<Own> = Own & {
  as?: ElementType;
  className?: string;
  style?: CSSProperties;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ref?: Ref<any>;
  children?: ReactNode;
  [key: string]: unknown;
};

/** A style object with private custom properties on it. Undefined entries are dropped. */
export function vars(style: CSSProperties | undefined, entries: Record<`--able-_${string}`, string | number | undefined>): CSSProperties {
  const out: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(entries)) if (value !== undefined) out[key] = value;
  return { ...out, ...style };
}

function assign<T>(ref: Ref<T> | undefined, node: T | null): void {
  if (typeof ref === 'function') ref(node);
  else if (ref) (ref as { current: T | null }).current = node;
}

/** One ref callback that feeds a component's own ref and the caller's. */
export function useMergedRef<T>(own: Ref<T>, outer: Ref<T> | undefined): RefCallback<T> {
  return useCallback(
    (node: T | null) => {
      assign(own, node);
      assign(outer, node);
    },
    [own, outer],
  );
}

/** A number kept inside a range. */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
