# The able design language

`@able.online/design` is one design system with two dials. A **kit** — about a
dozen parameters — is turned into tokens, and every component is written
against tokens only. Turning a dial never touches a component.

It shares its parameter model with [Aluminium](https://github.com/lab255/aluminium)'s
`DesignKit`, so the same kit themes a website and a native app.

## 1. The two dials

| Dial | Values | What it moves |
|---|---|---|
| **Language** | `technical` (square) · `friendly` (rounded) | Corner radius, stroke strength, elevation (flat vs shadow), neutral tint, easing (crisp vs spring), label style (mono, uppercase, tracked vs plain), heading weight and tracking. |
| **Purpose** | `marketing` · `product` · `machine` | Density, type base and ratio, control height, hit target, motion expression (expressive / functional / still), contrast, display ramp. |

```ts
import { createKit } from '@able.online/design';

const kit = createKit({ language: 'technical', purpose: 'machine' });
const site = createKit({ language: 'friendly', purpose: 'marketing', accent: '#E8590C' });
```

The six combinations are all first-class. Every story and sample is expected
to hold together under all six, in light and dark.

| | marketing | product | machine |
|---|---|---|---|
| **technical** | Engineering brand site: sharp grid, mono overlines, precise motion. | Pro tool: dense, flat, hairlines. | Equipment HMI: dark-first, high contrast, touch-safe, still. |
| **friendly** | Consumer site: soft corners, depth, spring, parallax. | Everyday app: roomy, rounded, gentle. | Appliance / kiosk panel: big rounded targets, calm status. |

Dials are shorthand for parameters. Set any parameter directly and use
`toAluminiumToml(kit)` to export the settings Aluminium supports.

### Canvas and texture

| Parameter | Values | Effect |
| --- | --- | --- |
| `canvas` | `{ light?, dark?, highContrast?: { light?, dark? } }` with opaque hex colours | Sets the window colour for each supplied scheme. The surface ladder and neutral hue follow it. Omitted schemes keep their ramp. Use `recolorKit(kit, { canvas: null })` to restore both ramps. |
| `texture` | `'dots'`, `'grid'`, `'grain'`, `'auto'` or `{ kind, scale?, intensity?, page? }` | Adds static ink to painted page grounds. Set `page: false` to reserve it for explicit bands. Off by default and in machine kits. Web only. |

```ts
createKit({
  language: 'technical', purpose: 'marketing', accent: '#0A6C94',
  canvas: { light: '#F5F6F8', dark: '#121418' },
  texture: { kind: 'dots', page: false },
});
```

### Shape and relief parameters

Five parameters sit beside the dials and work with any of the six kits:

| Parameter | Values | What it does |
| --- | --- | --- |
| `radius` | a number of px, `'pill'`, `{ base, style }`, or named steps such as `{ control: 6, xl: 12 }` | The corner radius of a control; the whole radius scale follows it, except steps set by name. Maps to Aluminium's `radius`; named steps are web only. |
| `corners` | `'round'` · `'squircle'` · a superellipse exponent | Corner geometry. A squircle is a true superellipse drawn with CSS `corner-shape`; radii grow by about 1.6× so it keeps the optical roundness of the arc it replaces. Browsers without `corner-shape` draw the arc at the original radius. Web only. |
| `relief` | `'flat'` · `'pop'` · `'inset'` | Start with `flat`, the default in every kit. For depth, prefer `pop` to raise controls and let them sink when pressed. Use `inset` sparingly for controls that sit in wells at rest and sink deeper when pressed. Web only. |
| `press` | `'none'` · `'subtle'` · `'firm'` · `'exaggerated'` | How much a control gives when pressed: how far each edge moves in, whatever the control's size. `none` 0 px (colour alone answers), `subtle` 0.25 px, `firm` 1 px, `exaggerated` 2.5 px (a visible squeeze, for playful or touch-first products). Defaults to `none` in every kit; a level set explicitly applies in every kit, machine included. Web only. |
| `spinner` | `'ring'` · `'dots'` · `'slashes'` | How every busy indicator under the kit is drawn (Spinner, an indeterminate ProgressCircle, a waiting Button, a loading ComboBox) unless the component says otherwise (`variant` / `spinnerVariant`). `ring` is the default. Carried as `data-able-spinner` on the scope. Web only. |

```ts
createKit({ language: 'friendly', purpose: 'product', radius: 14, corners: 'squircle', relief: 'pop' });
```

An app that has to match existing measurements can also set `controlHeight: { small, regular, large }` (px), `motion: { short, medium, long }` (ms), and `layerBase` or `layers` (`z-index`). Heights and durations set this way are final: density and speed do not scale them.

The following optional inputs live in `kit.web`. Aluminium ignores them.

| Input | Default | Behaviour |
| --- | --- | --- |
| `typeface` | `system` | Select `able`, `able-luxe` or `able-technical` for sans and display text. The host supplies the font. |
| `controlText.small` | `footnote` | Choose `body`, `callout` or `footnote`. The line steps down the ramp until it fits between two regular strokes, stopping at caption. In a compact region it follows the regional body step. |
| `rowHeight` | 36 px × kit density | Set a final row height in px independently of control heights. Values below 24 resolve to 24 and appear in `buildTokens(kit).warnings`. Regions still step rows and the hit target still applies. |
| `iconInk` | `full` | `quiet` uses secondary ink at rest on neutral ghost icon buttons. Hover, press, keyboard focus, expanded, selected and high contrast use full ink. |
| `toggleTrack` | From the body line and hit target | Set `{ width, height }` in px. The minimum height is 16 px or two thirds of the hit target, whichever is larger. Width is at least 1.5 times height. |
| `highlight` | `step` | `glide` moves one highlight between rows in transient lists. Scopes and portalled overlays carry the choice in `data-able-highlight`. Forced colours always use individual rows. |
| `tooltipDelay` | 700 ms | The first hover waits 0–2000 ms. A trigger can override the delay. Keyboard focus shows the tooltip immediately. |

The track's width floor rounds up to the next even pixel. Track and tooltip
clamps also appear in `buildTokens(kit).warnings` with the requested and used values.

Tokens: `--able-corner-shape`; `--able-relief` (`-1`, `0`, `1`); `--able-shadow-control` and `--able-shadow-control-pressed` (a control at rest and held); `--able-shadow-inset` (wells: fields, tracks, troughs); `--able-shadow-thumb`; `--able-control-sheen` and `--able-control-sheen-pressed` (a `background-image` layered over a filled control). Every one is a complete value that composes in a list, and is empty in a flat kit.

Rules for components:

- Never set `corner-shape` except to keep a true circle or pill: any element whose radius is `--able-radius-full`, `--able-radius-toggle` or `50%` declares `corner-shape: round` beside it.
- Relief is never the only carrier of state. Pressed, selected and disabled must still read in a flat kit and in forced colours.
- Light comes from above, in both schemes.
- Flat first. Flat is the default and the right answer for most products. When a product wants depth, prefer `pop`; use `inset` sparingly, for a panel that should read as cut in (a machine faceplate, a well of settings), not as a whole product's look.
- Press feedback is sized in pixels, not as a proportion: a wide button must not travel further than a small one. Use `--able-press-inset` (the distance each edge moves) where the control can size it, and `--able-press-scale` only as the fallback. Both are `0`/`1` under reduced motion. Chromium snaps a box positioned with `inset` to whole CSS pixels at every device pixel ratio, so a 0.25 px `subtle` press drawn that way paints nothing; a paint-only inset (`scale` or `clip-path`) draws it as a softened edge. A clip takes the outside of an outline, so grow the outline inward by the same amount: a stroke that thins or vanishes reads as a much larger squeeze. Switch both at once, without easing: borders land on whole pixels and clips between them, so an eased press thins and thickens the outline. A scaled press may ease, but never overshoot.

## 2. Principles

1. **Tokens, never values.** A component may not contain a colour, a font
   size, a radius or a duration. If a token is missing, add the token.
2. **Deference.** Chrome recedes; content and state lead. One accent. Colour
   means something (selection, status, a single call to action) or it is absent.
3. **Legible by construction.** Colours are solved for contrast in OKLCH, not
   picked. Body text meets 4.5:1 on every surface it can sit on, in both
   schemes; high contrast meets 7:1.
4. **Motion explains.** Motion shows where something came from, what changed,
   or how far you have scrolled. It is interruptible, it never blocks input,
   and it disappears under `prefers-reduced-motion` and in `still` kits.
   One exception: an indeterminate progress indicator is essential motion
   (still reads as stuck). It moves in every kit, `still` kits included, and
   pulses slowly in place under reduced motion; it never stops.
5. **State is never colour alone.** Status pairs colour with a glyph, a label
   or a shape. This is a hard rule for machine interfaces.
6. **Every state is designed.** Rest, hover, pressed, focus-visible, disabled,
   selected, invalid, loading, empty. A component without all that apply is
   not done.
7. **The keyboard is a first-class pointer.** Everything reachable, visible
   focus always, roving focus inside composites, Escape closes, focus returns.
8. **Idiom follows the platform; look follows the kit.** On the web that means
   respecting user font size (rem), colour scheme, contrast, reduced motion,
   forced colours, and RTL (logical properties only).

## 3. Token contract

All custom properties are prefixed `--able-`. Components read these and only
these. Names in the colour group are Aluminium's `ColorToken`s in kebab case.

A kit is applied to a **scope**, a root element. `scope="kit"`, the default, also styles plain elements inside it. `scope="tokens"` sets custom properties and the colour scheme only, for use inside an existing app, so a component must bring its own type, colour and box model and never lean on the reset. `tools/scope-audit` checks this.

Runtime and static kit sheets open with the full layer order and place their
rules in `able.tokens`. Use `renderTokens(kit, { layer: false })` to supply
your own wrapper. Host rules in `components` and `utilities` can override a
token on the same scope. Rules in `base` have lower priority.

Prefer `scheme="inherit"` when the host already sets CSS `color-scheme`.
Otherwise `scheme="class"` uses plain colours and a `darkSelector` (default
`.dark`). Give `DesignProvider`, or `kitRootProps`, `KitStyle` and
`DesignContext` together, the same scheme and selector. Put the selector on
an ancestor of both the page and its portals. Use a nested provider with
`scheme="light"` for a light island. These options belong to the scope.
`web.scheme` remains `auto`, `light` or `dark`.

Nested providers inherit class mode and its selector unless explicitly
overridden. Use a single valid CSS selector. Unbalanced delimiters, braces
and semicolons in `darkSelector` raise `RangeError`.

### Colour — `--able-color-*`

| Group | Tokens |
|---|---|
| Text | `label` `secondary-label` `tertiary-label` `placeholder` `link` |
| Icon buttons | `icon-label` follows `iconInk` for resting neutral ghost icons. Text labels keep their usual ink. |
| Accent | `accent` `on-accent` `accent-text` `focus-ring`, and on the web `accent-indicator` `on-accent-indicator` `accent-indicator-hover` `accent-indicator-pressed` |
| Selection | `selected-background` `selected-label` |
| Surfaces | `window-background` `control-background` `elevated-background` `group-background` `sidebar-background` `scrim` |
| Ground | `texture-ink` is label ink at the kit’s peak intensity. It is transparent without a texture and in high contrast. |
| Lines | `separator` `border` `strong-border` `group-border` |
| Fills | `fill-hover` `fill-pressed` `fill-disabled` |
| Status | `danger` `warning` `success` `info` and `*-background` for each |
| Web-derived | `accent-hover` `accent-pressed` `accent-subtle` `on-accent-subtle` `danger-hover` `danger-pressed` `inverse-hover` `inverse-pressed` `fill-track` `fill-track-hover` `track-border` `thumb` `raised-border` `control-border` (the 3:1 boundary of an input; use it for fields, checkboxes, radios and tracks) `disabled-border` `overlay-border` (popover, menu, tooltip, dialog edge: strong in flat kits) `skeleton` `control-raised` `on-danger` `on-success` `on-warning` `on-info` `danger-text` `success-text` `warning-text` `info-text` `inverse-background` `inverse-label` |
| Edges | `selected-edge` `danger-edge` `hover-edge`: transparent in standard contrast, 3:1 or better in high contrast. They outline something selected, invalid or hovered whose fill is too faint to show it. `--able-control-rim` is the same for a filled control. `outline-border` is the edge of an outlined button or choice card: `border` in standard contrast, `control-border` in high |
| Deprecated | `on-fill-hover` `on-fill-pressed`. Use the `-hover` or `-pressed` token of the fill |
| Agent | `agent` (fill), `on-agent`, `agent-text`, `agent-subtle`, `agent-edge` (always visible). The kit’s `agent` accepts a hex hue or `accent`. The web also provides `--able-agent-structure` (brackets in technical and machine) and `--able-agent-bracket` (arm length) for target marks. |
| Charts | `chart-1` … `chart-6`: categorical series. `chart-1` is the accent; each is solved to 3:1 on every surface (4.5:1 in high contrast). Always pair with a shape, pattern or direct label. The `hue` prop of `Avatar` and `IconTile` picks from the same six: for telling kinds of things apart, never for a state |

`accent` is a **fill** (3:1 against the window). `accent-text` is the accent
**as text** (4.5:1). Never use `accent` for text or `accent-text` for a fill.

Where the accent alone shows a state (a ticked box, a switch that is on, the
filled part of a slider or progress bar, the ends of a date range, the mark on
the current link), use `accent-indicator`, with `on-accent-indicator` for the
tick or text on it and `accent-indicator-hover` and `-pressed` under the
pointer. `accent` is 3:1 on the window, and a solid button is also known by its
label, so a bright accent may be fainter than that on a sidebar inside a panel.
`accent-indicator` is 3:1 on every surface, nested ones and selected rows
included. It is the accent itself whenever that already passes. A test fails if
a stylesheet that is not on its short list uses `accent` directly.

The same split holds for status: `danger` fills, `danger-text` reads.

Aluminium has only the second: its `danger` is the web's `danger-text`, and the
same for `warning`, `success` and `info`. The web's fills differ on purpose,
because a colour solved to be read as text is too dark as a fill in light and
washed out in dark. Text, links, accent fills, their labels, and the hover and
press washes are identical on both sides. `aluminium.test.ts` holds both the
match and the difference.

Every colour is emitted as `light-dark(<light>, <dark>)`; the scheme is chosen
with `color-scheme` on the scope. High-contrast overrides are emitted under
`@media (prefers-contrast: more)`.

Class mode emits plain values under the selected dark ancestor. An inverse
`Section` or `CTA` marks its dark region with `[data-able-inverse]`. Class
mode treats that region as a dark pane even on a light page.

To change a host theme, pass the kit and new seeds to
`recolorKit(kit, { accent: '#0E9384', status: { danger: '#C0392B' } })`.
It accepts partial status and neutral values, a focus ring colour (or
`null` to derive it), and an agent colour or `'accent'`. Colours are
`#RRGGBB` or `#RRGGBBAA`. An invalid colour throws `RangeError`.
Unchanged seeds return the original kit. Changing a seed solves both
schemes and all related states together, including the ink on a fill.

A canvas uses opaque `#RRGGBB` colours. Both `createKit` and `recolorKit`
rebuild text, fills and boundaries against the resulting surfaces.
`buildTokens(kit).warnings` reports clamped colours. Malformed or translucent
colours throw `RangeError`. Until Aluminium supports canvases, native exports
omit them and `validateKit` reports a `canvas-native` warning.

`skeleton` uses label ink at 10% in light and 13% in dark. It stays quieter
than the empty progress track on the same surface.

### Texture — `--able-texture-*`

| Token | Meaning |
| --- | --- |
| `--able-texture-mask` | Repeating mask for the kit's pattern, or `none` without one |
| `--able-texture-pitch` | Tile size in CSS pixels. Dots use 12, 16 or 24 px and grids use 24, 32 or 48 px for `fine`, `regular` or `coarse`. Grain always uses 192 px. |

`createKit` solves contrast at the strongest pixel allowed by
`--able-color-texture-ink`. Intensity is `subtle`, `regular` or `strong`.
All three patterns default to `subtle`.
`Section`, `Hero` and `CTA` can request a layer with `texture`, select a
different kind, or force an opaque band with `texture={false}`. A plain band
otherwise lets the page pattern continue. Keep cards, controls and overlays
flat. Use one `Texture` on a host ground with its own opaque window or group
background, relative positioning and `isolation: isolate`.

Match `<Texture ground="group" />` or `<Texture ground="window" />` to the
parent's background. The selector `:has(> .able-Texture[data-ground])` sets
`--able-texture-ground` on that parent so controls have a solid backing in
the same colour. The backing defaults to the window background. This
scope-only property stays out of the generated token set. A nested kit
that leaves the ground unpainted keeps the existing backing. A painted
scope resets it.

High contrast, forced colours, reduced transparency, print and machine kits
suppress texture. See [Canvas and texture](CANVAS.md) for the ranges and
[the accessibility guide](ACCESSIBILITY.md#contrast-on-texture) for the
measurement method.

### Space — `--able-space-*`

Scale: `xxs` `xs` `sm` `md` `lg` `xl` `xxl` (a 4px grid × density), extended
for pages with `3xl` `4xl` `5xl` `6xl`.
Semantic: `control` (between sibling controls) · `related` (label to control)
· `group` (between groups) · `section-header` · `button` · `row-inset-x`
`row-inset-y` · `window-margin` · `gutter` (fluid page gutter) · `section`
(fluid vertical rhythm between page sections).

Prefer semantic space. Use the scale for bespoke layout.

The gutter, section spacing and display type sizes are fluid in `cqi`: they follow the nearest query container, or the viewport when there is none, so a section in a narrow pane scales to the pane. An element is never its own query container: put gutter or section padding on a child of the container, not on the container itself.

### Shape — `--able-radius-*`, `--able-stroke-*`

Radii: `none` `small` `medium` `large` `xl` `full` `group`, plus `control`
(what a button or field uses: `medium`, or `full` in a pill kit) and `toggle`
(switch tracks, chips, badges: fully round, or square in a sharp kit).

Overlays have their own, so their corners follow what is inside them:
`popover` is the corner of a menu's rows (`row`, friendly kits only) plus the
padding and border around them, so the two curves run parallel. `dialog` is 2.4
times the control radius, 32 px at most, and always rounder than `popover`; it is
shared by dialogs, sheets and the command palette. Setting `radius.large` or
`radius.xl` on the kit replaces `popover` or `dialog`.
Strokes: `hairline` `regular` `strong`.

### Type

#### Able Type

`createKit({ typeface: 'able' })` selects Able Type Sans. Use `able-luxe` for
Luxe Sans or `able-technical` for Technical Sans. The exported `Typeface`
also accepts `system`, the default. This web-only option takes precedence
over `web.typeface`. [Install the alpha separately](ADOPTION.md#able-type).

The sans and display stacks try the Able Type name, the alpha Typable name
and then the usual system stack. Automatic optical sizing handles spacing,
so tracking is zero on those faces. Each explicit `web.fonts.sans` or
`web.fonts.display` replaces just that stack and keeps its usual tracking.
`web.display.tracking` wins for the display ramp. Mono and the tracking on
technical labels and overlines stay as they are.

Technical and machine kits use tabular figures. Readouts also request a
slashed zero with Able Type. Display prices keep proportional figures.

#### Text roles

Families: `--able-font-sans` `--able-font-mono` `--able-font-display`.
Roles, each with `-size` `-line` `-weight` `-tracking` and a `font` shorthand
at `--able-text-<role>`:

`large-title` `title1` `title2` `title3` `headline` `body` `callout`
`footnote` `caption` — Aluminium's nine roles — plus the web roles
`display1` `display2` `display3` (fluid, for heroes), `lead` (large body)
and `overline` (a small label above a heading).

Sizes are `rem`. Display roles are fluid (`clamp()`).

Language details: `--able-label-case` (`uppercase` | `none`),
`--able-label-tracking`, `--able-label-font` (mono in technical kits),
`--able-numeric` (`tabular-nums` in technical and machine kits), and
`--able-text-label` (the font of a field or group label).

`--able-text-readout` (with `-size`, `-line`, `-weight`, `-tracking`) is the role for a live value read at a distance: fixed in rem, largest in machine kits (3rem), and independent of the display scale. Set `font-variant-numeric: tabular-nums` with it.

### Controls

`--able-control-height-{small,regular,large}` · `--able-control-padding-x`
· `--able-control-weight` · `--able-press-scale` · `--able-row-height`
· `--able-icon-stroke` `--able-icon-cap` `--able-icon-join`
· `--able-hit-target` (minimum interactive extent: 24 fine, 44 coarse, 48
machine) · `--able-focus-width` `--able-focus-offset`.

`--able-text-control-small` and its `-size`, `-line`, `-weight` and
`-tracking` parts give small controls their fitted text role.
`--able-toggle-track-width` and `--able-toggle-track-height` size the switch
and its column in a settings list. Both are emitted in rem. The default
track follows regional body text, with its width rounded to an even pixel.

`data-able-density` on an element, or `DensityRegion`, steps control and row
heights, spacing and body text for that region: `regular` is the kit's own
density, `compact` and `comfortable` one step either side. Compact never takes a
control below 24 px, and kits for touch or gloves keep control and row heights.
Read the tokens where they are used; a value computed at the root does not follow
a region.

### Elevation

`--able-shadow-{raised,overlay,dialog,drag}`, the small control shadows
`--able-shadow-{control,inset,thumb}`, and
`--able-surface-{raised,overlay,dialog}`. In a flat kit shadows are an empty shadow (`0 0 0 0 transparent`, never
`none`, so a shadow token is always safe inside a `box-shadow` list)
and separation comes from strokes; in a tinted kit surfaces step in
lightness.

### Motion

`--able-duration-{short,medium,long}` · `--able-ease` (standard)
`--able-ease-out` `--able-ease-in` `--able-ease-emphasis` (spring in friendly
kits, a crisp decelerate in technical ones) · `--able-expression` (`0` still,
`0.5` functional, `1` expressive: multiply travel, parallax depth and zoom by
it) · `--able-motion-distance` (how far a reveal travels).

### Layers — `--able-layer-*`

These are `z-index` levels, not cascade layers.

`sticky` (10), `header` (20), `progress` (30), `overlay` (1000: popovers, menus, tooltips, dialogs and sheets, which stack by document order so a menu opened from a dialog sits above it), `toast` (1100). Never write a literal `z-index` above 3; use a layer.

### Character

The language dial as numbers, for patterns that draw ornament:
`--able-structure` (`1` technical, `0` friendly: multiply guide-line widths,
crop marks and index numerals by it) and `--able-depth` (`1` shadow, `0.5`
tinted, `0` flat: multiply decorative lift, tilt and glow by it).

Under reduced motion every duration is `0.01ms` and `--able-expression` is `0`.

## 4. Component anatomy

- Root class `able-<Name>`; parts `able-<Name>-<part>`.
- Variants as data attributes: `data-variant`, `data-size`, `data-tone`.
- States from React Aria: `[data-hovered]` `[data-pressed]`
  `[data-focus-visible]` `[data-disabled]` `[data-selected]` `[data-invalid]`.
  Never `:hover` (it sticks on touch) and never `:focus` (use focus-visible).
- All rules live in `@layer able.components` so an app's own CSS wins without
  specificity fights. `styles/layers.css` fixes the order, Tailwind's layers
  included: `properties, theme, base, able.reset, able.tokens, able.base,
  able.components, able.patterns, able.utilities, components, utilities`.
- Overlays read `useOverlayContainer()`, so `OverlayContainer` can place them
  inside another library's dialog.
- Logical properties only (`padding-inline`, `inset-block-start`, …).
- Transitions list properties explicitly and use the motion tokens.
- Focus: `outline: var(--able-focus-width) solid var(--able-color-focus-ring);
  outline-offset: var(--able-focus-offset)`. Never remove an outline without
  replacing it. Keep a visible indicator in `forced-colors`.
- Minimum hit target: a control smaller than `--able-hit-target` extends its
  hit area with a pseudo-element; it does not shrink the target.
- Every component accepts `className`, `style`, a `ref`, and spreads the rest.

### Language

No user-visible or screen-reader string is hard-coded in a component.
Register English defaults with `defineMessages(namespace, defaults)` in
`src/react/messages/catalogue.ts`. Use plain strings or typed formatters for
whole messages. Pass the React Aria `useLocale().locale` to locale-sensitive
formatters, including `Intl.PluralRules` for counts.

`useMessages('pagination', strings)` resolves English defaults, then the
nearest provider's translations, then the component's `strings` prop
(`Strings<'pagination'>`). Nested providers inherit omitted keys. Set
`messages` on `DesignProvider`, `DesignContext` or `MessagesProvider` and
set the locale with `I18nProvider`. Use `Messages` for partial translations,
`MessageCatalogue` for a complete language and `enMessages` to enumerate keys.

```tsx
const messages = {
  pagination: {
    previous: 'Précédente',
    next: 'Suivante',
    summary: (page, total, locale) =>
      `Page ${page.toLocaleString(locale)} sur ${total.toLocaleString(locale)}`,
  },
} satisfies Messages;
```

## 5. Variants shared by all controls

| Prop | Values |
|---|---|
| `variant` | `solid` (the one primary action) · `soft` (tinted) · `outline` · `ghost` · `link` |
| `tone` | `accent` · `neutral` · `danger` |
| `size` | `small` · `regular` · `large` |

A view has at most one `solid` `accent` control.

### Selection and current

- **Single selection** uses a trailing check. **Multiple selection** uses a leading checkbox, with select-all only for non-empty tables.
- Full content rows in lists and tables also put `accent-subtle` behind selected rows and keep primary text.
- Options in transient pickers (select, combo box, menu) use the mark alone.
- **Current navigation** is not selection: it uses a neutral fill, weight and `aria-current`, never the accent wash.

### Layout stability

A state change never moves or resizes anything the person did not ask to change. Hover, focus, press, selected, checked, invalid, disabled, pending and loading all keep a control's border box exactly where it was, and keep its siblings where they were.

- **Reserve, never insert.** Check marks, spinners, sort arrows, clear buttons, counters and validation icons own a slot of fixed size that exists in every state. Show them with `visibility` or opacity, not by mounting them.
- **Constant edges.** A border never changes width between states. Draw the thicker selected, focused or invalid edge with `outline` or an inset `box-shadow`.
- **Constant text width.** If selected or current text gets heavier, reserve the heavier width (a hidden duplicate of the label in the heavy weight, in the same grid cell) so neighbours stay put. The same holds for a label that changes ("Save" to "Saving…"): size the control to its widest label.
- **Press feedback is paint.** Use colour, shadow or a `transform`; never padding, margin, border or size.
- **Disclosure grows on the block axis only.** Accordion, Disclosure, Tree rows, expanding table rows and inline messages hold their inline size whether open or closed, in any container, including one that shrink-wraps. Opening pushes content below; nothing above or beside moves.
- **Messages have a home.** Help text and error text share one slot under the field. Where a form row must not grow (dense tables, operator screens, toolbars), reserve the line.
- **Overlays do not touch the page.** Opening a popover, menu, dialog or toast leaves the page behind it where it was, including when the scrollbar is locked (`scrollbar-gutter: stable` or compensation).
- **Scrollbars have a reserved place.** The page and every content pane that scrolls vertically set `scrollbar-gutter: stable`, so content keeps its width whether or not there is anything to scroll. Navigation columns do not: an empty gutter beside a short menu reads as a mistake, so they take a thin scrollbar only when they overflow. A list that can be short or long keeps the pane; only the rows change.
- **Selecting is not disclosing.** Choosing a row in a tree or list never opens or closes a branch. Only the disclosure control does, and it never closes a sibling the person opened.
- **Loading keeps the shape.** A skeleton has the dimensions of what replaces it; numbers that update use tabular figures and a width fixed to the widest expected value.

`tools/layout-shift` checks this for every story.

## 6. Motion rules

| Kind | Duration | Easing | Notes |
|---|---|---|---|
| State change (hover, press, toggle) | short | standard | Press responds on pointer-down. |
| Travelling highlight | short | standard | Transform only. Jump under reduced motion. |
| Enter (popover, dialog, toast) | medium | emphasis | Origin-aware: grows from its trigger. |
| Exit | short | in | Exits are faster than entrances. |
| Page reveal on scroll | long | out | Once. Opacity plus ≤ `--able-motion-distance`. Staggers ≤ 60ms, ≤ 6 items. |
| Parallax / zoom | scroll-linked | linear | Transform and opacity only. Depth × `--able-expression`. |

Use `--able-ease-emphasis` for position and size changes, including thumbs,
sliding pieces and entrances. `emphasis: 'spring'` gives a small overshoot
in CSS. Still kits always use the crisp curve. Colour and opacity use
`--able-ease`, exits use `--able-ease-in`, and `--able-expression` scales
distance while the curve stays fixed. Keep JavaScript springs out of components.

### Busy indicators

Rings, bars, sweeps and the slashes' travelling emphasis move continuously in
every kit, with linear or eased motion and never in steps: stepped motion
reads as a stutter. `still` (machine) kits move them at a calmer pace, not
in steps. Steps are allowed only where the drawing itself is discrete: the
`dots` spinner advances one dot per step. Under reduced motion nothing turns
or travels; the indicator pulses its opacity slowly in place (a dashed ring
or striped bar, so it cannot be read as a value). An in-progress or
indeterminate indicator draws nothing but itself: no tick, centre glyph or
zero-length stroke until the value is complete.

The `slashes` drawing is three parallelograms leaning forward like `///`,
15.8° from vertical (`SLASH_LEAN_DEG`, the lean of the `/` in Able's own
typeface), with emphasis passing from the first bar to the last.

Scroll-linked effects use CSS scroll timelines where available and fall back
to a rAF hook; they never run layout. Nothing moves more than the user did.

## 7. Machine interfaces

- **Dark first, high contrast, still.** No decorative motion; state changes
  are immediate (≤ short) so the display never lags the machine.
- **Alarm colours are reserved.** `danger` `warning` `success` `info` appear
  only for live state. The accent is never red, amber or green.
- **Priority is a shape, a glyph, a word and a colour**, in that order of
  robustness. Unacknowledged alarms may blink at ≤ 2Hz; acknowledged do not.
- **Values are data.** Numerals are tabular, units are secondary, stale or
  bad-quality values are visibly marked, never silently shown.
- **Consequential actions are deliberate.** Hold-to-confirm or arm-then-act;
  never a single tap for something physical and irreversible.
- **Targets are 48px** with 8px separation; nothing depends on hover.

## 8. Accessibility bar

WCAG 2.2 AA throughout, AAA contrast in high-contrast mode. Each component
ships with: keyboard map, roles and names, focus management, a reduced-motion
path, a forced-colours check, RTL check, and a story that passes axe.
