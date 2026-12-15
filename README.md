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

## Entry points

| Import | Contents |
|---|---|
| `@able.online/design` | `createKit`, `kits`, `buildTokens`, `kitCss`, `kitRootProps`, the engine. Server-safe. |
| `@able.online/design/react` | Provider and core components. |
| `@able.online/design/marketing` | Motion primitives and page sections. |
| `@able.online/design/machine` | Machine and equipment (HMI) components. |
| `@able.online/design/aluminium` | `toAluminiumKit`, `toAluminiumToml`, `fromAluminiumKit`. |
| `@able.online/design/styles.css` | Component styles, with the house kit as fallback tokens. |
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
- `apps/site` (Next.js) and `apps/console` (Vite) are sample consumers.
- `native/` holds the Rust golden checks and an Aluminium sample app.
