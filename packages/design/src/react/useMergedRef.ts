'use client';

import { useCallback, type Ref, type RefCallback } from 'react';

/** Attaches one ref and returns how to detach it: the ref's own cleanup if it gave one, `null` if it did not. */
function attach<T>(ref: Ref<T> | undefined, node: T): () => void {
  if (typeof ref === 'function') {
    const cleanup = ref(node);
    return typeof cleanup === 'function' ? cleanup : () => void ref(null);
  }
  if (ref) {
    ref.current = node;
    return () => {
      ref.current = null;
    };
  }
  return () => {};
}

/**
 * One ref callback that feeds a component's own ref and the caller's.
 *
 * Its identity follows the refs, so when a caller passes a different one on a
 * later render React detaches the old and attaches the new. It returns a
 * cleanup (React 19), so a function ref that returns one has it run.
 */
export function useMergedRef<T>(own: Ref<T> | undefined, outer: Ref<T> | undefined): RefCallback<T> {
  return useCallback(
    (node: T | null) => {
      if (node === null) return;
      const detach = [attach(own, node), attach(outer, node)];
      return () => {
        for (const run of detach) run();
      };
    },
    [own, outer],
  );
}
