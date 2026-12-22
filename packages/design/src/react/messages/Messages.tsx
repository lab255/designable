'use client';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import {
  enMessages,
  type MessageCatalogue,
  type Messages,
  type MessageNamespace,
  type Strings,
} from './catalogue';

// Optional labels passed through by wrappers may be undefined. Keep the inherited
// message in that case, including when the inherited value is a formatter.
function overlay<T extends object>(base: T, patch?: Partial<T>): T {
  if (!patch) return base;
  const result = { ...base };
  for (const key of Object.keys(patch) as (keyof T)[]) {
    const value = patch[key];
    if (value !== undefined) result[key] = value;
  }
  return result;
}

const Context = /* @__PURE__ */ createContext<Messages>({});
export interface MessagesProviderProps {
  messages?: Messages;
  children?: ReactNode;
}

/** Translate a subtree, including its portals. Nested providers inherit omitted namespaces and keys. */
export function MessagesProvider({ messages, children }: MessagesProviderProps) {
  const parent = useContext(Context);
  const value = useMemo(() => {
    if (!messages) return parent;
    const merged = { ...parent };
    function merge<N extends MessageNamespace>(key: N) {
      merged[key] = overlay<Strings<N>>(parent[key] ?? {}, messages?.[key]);
    }
    for (const key of Object.keys(messages) as MessageNamespace[]) merge(key);
    return merged;
  }, [parent, messages]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

/** Resolve English defaults, ancestor translations and finally one component's overrides. */
export function useMessages<N extends MessageNamespace>(
  namespace: N,
  overrides?: Strings<N>,
): MessageCatalogue[N] {
  return useNamespace(namespace, enMessages, overrides);
}

/** @internal Static calls in the package pass only their own namespace. */
export function useNamespace<N extends MessageNamespace>(
  namespace: N,
  defaults: Pick<MessageCatalogue, N>,
  overrides?: Strings<N>,
): MessageCatalogue[N] {
  const inherited = useContext(Context)[namespace];
  return useMemo(
    () => overlay(overlay(defaults[namespace], inherited), overrides),
    [namespace, defaults, inherited, overrides],
  );
}
