'use client';

import { createContext, useContext, useMemo, type CSSProperties, type ElementType, type ReactNode } from 'react';
import { buildTokens, defaultKit, kitRootProps, type AbleKit, type Scheme, type TokenSet } from '../../tokens/index';

const TokenContext = createContext<TokenSet | null>(null);
const SchemeContext = createContext<Scheme | null>(null);

export interface KitStyleProps {
  /** The kit whose tokens to emit. */
  kit: AbleKit;
}

/**
 * Emits a kit's tokens as a stylesheet. React hoists it into `<head>` and
 * de-duplicates by kit, so it is safe to render anywhere, on the server or
 * the client, any number of times.
 */
export function KitStyle({ kit }: KitStyleProps) {
  const tokens = useMemo(() => buildTokens(kit), [kit]);
  return (
    <style href={`able-kit-${tokens.id}`} precedence="able-kit">
      {tokens.css}
    </style>
  );
}

export interface DesignProviderProps {
  /** The kit to apply. Defaults to the house kit. */
  kit?: AbleKit;
  /** `auto` follows the user's system setting. Defaults to the kit's own scheme. */
  scheme?: Scheme;
  /** Paint the kit's window background behind the content. */
  paint?: boolean;
  /** The element to render. Defaults to `div`. */
  as?: ElementType;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

/**
 * Applies a kit to a subtree. Scopes nest: a provider inside another
 * re-themes just that part of the page, the way Aluminium's `ThemeScope` does.
 */
export function DesignProvider({
  kit = defaultKit,
  scheme: schemeProp,
  paint = false,
  as: Tag = 'div',
  className,
  style,
  children,
}: DesignProviderProps) {
  const tokens = useMemo(() => buildTokens(kit), [kit]);
  const scheme = schemeProp ?? kit.web.scheme;
  return (
    <TokenContext.Provider value={tokens}>
      <SchemeContext.Provider value={scheme}>
      <style href={`able-kit-${tokens.id}`} precedence="able-kit">
        {tokens.css}
      </style>
      <Tag {...kitRootProps(kit, { scheme, paint })} className={className} style={style}>
        {children}
      </Tag>
      </SchemeContext.Provider>
    </TokenContext.Provider>
  );
}

export interface DesignContextProps {
  /** The kit already applied to an ancestor element. */
  kit: AbleKit;
  /** The scheme applied with it. Defaults to the kit's own scheme. */
  scheme?: Scheme;
  children?: ReactNode;
}

/**
 * Declares the kit for a tree whose root element already carries it, without
 * rendering an element. Use it when `kitRootProps` is spread on `<html>` (a
 * Next.js layout, a server-rendered document): components and portalled
 * overlays then read the same kit and scheme as the page.
 */
export function DesignContext({ kit, scheme, children }: DesignContextProps) {
  const tokens = useMemo(() => buildTokens(kit), [kit]);
  return (
    <TokenContext.Provider value={tokens}>
      <SchemeContext.Provider value={scheme ?? kit.web.scheme}>
        <style href={`able-kit-${tokens.id}`} precedence="able-kit">
          {tokens.css}
        </style>
        {children}
      </SchemeContext.Provider>
    </TokenContext.Provider>
  );
}

/**
 * The resolved tokens of the nearest kit: for code that must compute with
 * them (charts, canvas). Styling should use the CSS custom properties.
 */
export function useTokens(): TokenSet {
  const tokens = useContext(TokenContext);
  return useMemo(() => tokens ?? buildTokens(defaultKit), [tokens]);
}

/** The nearest kit. */
export function useKit(): AbleKit {
  return useTokens().kit;
}

/** The scheme of the nearest provider, or the kit's own default. */
export function useScheme(): Scheme {
  const scheme = useContext(SchemeContext);
  const kit = useKit();
  return scheme ?? kit.web.scheme;
}

/**
 * The attributes that put an element under the nearest kit and scheme.
 * Spread them on anything rendered outside the provider's subtree, such as
 * a popover or dialog portalled to `<body>`, so it keeps the kit.
 */
export function useKitScope(options: { paint?: boolean } = {}): ReturnType<typeof kitRootProps> {
  const kit = useKit();
  const scheme = useScheme();
  return useMemo(() => kitRootProps(kit, { scheme, paint: options.paint }), [kit, scheme, options.paint]);
}
