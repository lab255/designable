# design.able.online

`@able.online/design` is a parameterised design system for the web (React,
Vite, Next.js) and for [Aluminium](https://github.com/lab255/aluminium)'s
native widgets. One **kit** of about a dozen parameters decides everything:
colour, type, shape, density, depth and motion.

Two dials cover most of the range:

| | marketing | product | machine |
|---|---|---|---|
| **technical** (square) | engineering brand site | dense pro tool | equipment HMI |
| **friendly** (rounded) | consumer site | everyday app | appliance or kiosk panel |

```tsx
import { createKit } from '@able.online/design';
import { DesignProvider, Button } from '@able.online/design/react';
import '@able.online/design/styles.css';

const kit = createKit({ language: 'technical', purpose: 'machine' });

<DesignProvider kit={kit} paint>
  <Button variant="solid">Start line</Button>
</DesignProvider>
```

The same kit themes a native app:

```ts
import { toAluminiumToml } from '@able.online/design/aluminium';
writeFileSync('brand.kit.toml', toAluminiumToml(kit));
```

```rust
App::new().theme(DesignKit::from_toml(include_str!("brand.kit.toml"))?.build())
```

The colour and metric engine is a line-for-line port of Aluminium's
`DesignKit` builder, checked against goldens generated from the Rust crate, so
a kit resolves to the same colours and sizes on both sides.

## Install

```sh
npm i "git+https://github.com/lab255/designable.git#<commit>"
```

Use a commit from the `release` branch, which holds the built package; it is
not on npm yet. It needs React 19. To add it to an app that already has its own
styles, Tailwind or another component library, read
[`docs/ADOPTION.md`](docs/ADOPTION.md). Changes are in the
[`CHANGELOG`](CHANGELOG.md).

## Entry points

| Import | Contents |
|---|---|
| `@able.online/design` | `createKit`, `kits`, `buildTokens`, `kitCss`, `kitRootProps`, the engine. Server-safe. |
| `@able.online/design/react` | Provider and core components. |
| `@able.online/design/marketing` | Motion primitives and page sections. |
| `@able.online/design/machine` | Machine and equipment (HMI) components. |
| `@able.online/design/aluminium` | `toAluminiumKit`, `toAluminiumToml`, `fromAluminiumKit`. |
| `@able.online/design/styles.css` | Component styles, with the house kit as fallback tokens. |
| `@able.online/design/styles/*.css` | The same, one file per family: `core`, `react`, `marketing`, `machine`. |
| `@able.online/design/layers.css` | The cascade layer order alone, to import before Tailwind. |
| `@able.online/design/themes/<language>-<purpose>.css` | A static kit on `:root`. |

In Next.js, theme the whole page from the root layout:

```tsx
<html lang="en" {...kitRootProps(kit, { paint: true })}>
  <body><KitStyle kit={kit} />{children}</body>
</html>
```

## Develop

```sh
. ./env.sh && bun install
bun run storybook        # every story, under any kit: use the toolbar dials, or "All six"
bun run test             # token contract, engine parity with Aluminium, legibility
bun run build
```

- [`docs/DESIGN_LANGUAGE.md`](docs/DESIGN_LANGUAGE.md): principles and the token contract.
- [`AGENTS.md`](AGENTS.md): repository layout and the rules components follow.
- [`docs/ADOPTION.md`](docs/ADOPTION.md): using it inside an existing app.
- `apps/site` (Next.js) and `apps/console` (Vite) are sample consumers.
  `apps/tailwind` is an existing Tailwind and Radix app adopting the system,
  with browser tests.
- `native/` holds the Rust golden checks and an Aluminium sample app.
