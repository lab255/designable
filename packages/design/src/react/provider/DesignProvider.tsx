'use client';

import { createContext, useContext, useMemo, type ComponentPropsWithRef, type CSSProperties, type ElementType, type ReactNode } from 'react';
import { buildTokens, defaultKit, kitRootProps, type AbleKit, type Density, type KitRootOptions, type Scheme, type Scope, type TokenSet } from '../../tokens/index';

import { MessagesProvider } from '../messages/Messages';
import type { Messages } from '../messages/catalogue';

const TokenContext = createContext<TokenSet | null>(null);
/** How the kit was applied, so a portalled overlay can be put under it the same way. */
const RootContext = createContext<Pick<KitRootOptions, 'scheme' | 'scope'>>({});
const DensityContext = createContext<Density | undefined>(undefined);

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
  /**
   * `auto` follows the user's system setting; `inherit` follows the CSS
   * `color-scheme` already on the page, for an app that switches with a class.
   * Defaults to the kit's own scheme.
   */
  scheme?: Scheme | 'inherit';
  /**
   * `kit` styles everything inside: element reset, base type, selection and
   * focus. `tokens` sets custom properties and the colour scheme and leaves
   * the app's own elements alone. Defaults to the scope of the provider
   * around this one, or `kit`.
   */
  scope?: Scope;
  /** The density of this subtree, relative to the kit. */
  density?: Density;
  /** Paint the kit's window background behind the content. */
  paint?: boolean;
  /** The element to render. Defaults to `div`. */
  as?: ElementType;
  className?: string;
  style?: CSSProperties;
  /** Partial translations inherited by components and overlays. */
  messages?: Messages;
  children?: ReactNode;
}

/**
 * Applies a kit to a subtree. Scopes nest: a provider inside another
 * re-themes just that part of the page, the way Aluminium's `ThemeScope` does.
 */
export function DesignProvider({
  kit = defaultKit,
  scheme: schemeProp,
  scope: scopeProp,
  density,
  paint = false,
  as: Tag = 'div',
  className,
  style,
  messages,
  children,
}: DesignProviderProps) {
  const tokens = useMemo(() => buildTokens(kit), [kit]);
  const scheme = schemeProp ?? kit.web.scheme;
  // A provider inside a tokens-only app stays tokens-only unless it says otherwise.
  const parent = useContext(RootContext);
  const scope = scopeProp ?? parent.scope;
  const root = useMemo(() => ({ scheme, scope }), [scheme, scope]);
  return (
    <TokenContext.Provider value={tokens}>
      <RootContext.Provider value={root}>
        {/* A nested kit starts again at its own density, as its tokens do. */}
        <DensityContext.Provider value={density}>
          <style href={`able-kit-${tokens.id}`} precedence="able-kit">
            {tokens.css}
          </style>
          <Tag {...kitRootProps(kit, { ...root, density, paint })} className={className} style={style}>
            <MessagesProvider messages={messages}>{children}</MessagesProvider>
          </Tag>
        </DensityContext.Provider>
      </RootContext.Provider>
    </TokenContext.Provider>
  );
}

export interface DesignContextProps {
  /** The kit already applied to an ancestor element. */
  kit: AbleKit;
  /** The scheme applied with it. Defaults to the kit's own scheme. */
  scheme?: Scheme | 'inherit';
  /** The scope applied with it. Defaults to `kit`. */
  scope?: Scope;
  /** The density applied with it, if any. */
  density?: Density;
  /** Partial translations inherited by components and overlays. */
  messages?: Messages;
  children?: ReactNode;
}

/**
 * Declares the kit for a tree whose root element already carries it, without
 * rendering an element. Use it when `kitRootProps` is spread on `<html>` (a
 * Next.js layout, a server-rendered document): components and portalled
 * overlays then read the same kit and scheme as the page.
 */
export function DesignContext({ kit, scheme: schemeProp, scope, density, messages, children }: DesignContextProps) {
  const tokens = useMemo(() => buildTokens(kit), [kit]);
  const scheme = schemeProp ?? kit.web.scheme;
  const root = useMemo(() => ({ scheme, scope }), [scheme, scope]);
  return (
    <TokenContext.Provider value={tokens}>
      <RootContext.Provider value={root}>
        <DensityContext.Provider value={density}>
          <style href={`able-kit-${tokens.id}`} precedence="able-kit">
            {tokens.css}
          </style>
          <MessagesProvider messages={messages}>{children}</MessagesProvider>
        </DensityContext.Provider>
      </RootContext.Provider>
    </TokenContext.Provider>
  );
}

export interface DensityRegionProps extends ComponentPropsWithRef<'div'> {
  /** `compact` is a step tighter than the kit, `comfortable` a step roomier, `regular` the kit's own. */
  density: Density;
  /** The element to render. Defaults to `div`. */
  as?: ElementType;
}

/**
 * Sets the density of one region: a compact inspector beside a roomy page.
 * Row and control heights, spacing and body text follow; targets stay at
 * least 24 px, and a kit for fingers or gloves keeps its heights.
 *
 * The plain attribute `data-able-density` does the same for anything inside
 * the element. Use this component when the region opens menus, popovers or
 * dialogs: those render at the end of the page, and only this carries the
 * density to them.
 */
export function DensityRegion({ density, as: Tag = 'div', ...rest }: DensityRegionProps) {
  return (
    <DensityContext.Provider value={density}>
      <Tag {...rest} data-able-density={density} />
    </DensityContext.Provider>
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

/** The scheme of the nearest provider, or the kit's own default. `inherit` means the page decides. */
export function useScheme(): Scheme | 'inherit' {
  const { scheme } = useContext(RootContext);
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
  const { scope } = useContext(RootContext);
  const density = useContext(DensityContext);
  return useMemo(() => kitRootProps(kit, { scheme, scope, density, paint: options.paint }), [kit, scheme, scope, density, options.paint]);
}
