# Working in this repository

`@able.online/design` is a parameterised design system for the web (React,
Vite, Next.js) and [Aluminium](https://github.com/lab255/aluminium). Read
[`docs/DESIGN_LANGUAGE.md`](docs/DESIGN_LANGUAGE.md) first: it is the contract.
The bar is Apple-level polish: restraint, exact alignment, every state designed.

## Layout

```
packages/design/            the published package
  src/engine/               Aluminium's DesignKit → Theme builder, ported 1:1 (golden-tested against Rust; do not edit casually)
  src/kit/                  the two dials (language × purpose) → a kit
  src/tokens/               kit → CSS custom properties
  src/styles/               layers, reset, base
  src/react/                core components        → @able.online/design/react
  src/marketing/            marketing + motion     → @able.online/design/marketing
  src/machine/              machine / HMI          → @able.online/design/machine
  .storybook/               every story renders under a kit from the toolbar
apps/                       sample sites; apps/tailwind is the adoption test bed (Tailwind v4 + Radix)
native/                     Rust: kit goldens, Aluminium samples
tools/shoot.mjs             screenshot stories with headless Chromium
tools/scope-audit/          find components that depend on the page's reset or on Able's
tools/bundle/               check that webpack leaves unused controls out of a page
tools/release.mjs           put the built package on the `release` branch, for git installs
```

## Commands

Run `. ./env.sh` first in every shell: it keeps tool caches inside the repo.

```sh
bun install                                   # workspace install
node_modules/.bin/vitest run                  # unit tests (token contract, engine parity, legibility)
cd packages/design
  ../../node_modules/.bin/tsc -p tsconfig.json   # typecheck
  node scripts/build.mjs                          # build dist/
  node_modules/.bin/storybook build -o <dir>      # static Storybook
bun run test:bundle                           # after a build: webpack drops unused controls
node tools/shoot.mjs --static <dir> --out .cache/shots --globals "kits:all;scheme:dark" <story-id>...
```

`tools/shoot.mjs`, `tools/scope-audit` and the browser tests in `apps/tailwind`
(`bun run --filter @able.online/tailwind e2e`, after a build) launch Chromium, which cannot start
inside the macOS command sandbox; those commands need to run unsandboxed. Look at your
screenshots. A component is not done until you have seen it under all six
kits (`kits:all`) in light and dark.

## Rules for components

1. **Tokens only.** No colours, font sizes, radii, shadows or durations in a
   component. `contract.test.ts` fails on a literal colour or an undefined
   token. Private per-component variables are `--able-_name`. If the system
   lacks a token you need, add it in `src/tokens/build.ts` (for every kit) and
   document it in `DESIGN_LANGUAGE.md`; do not hard-code around it.
2. **One folder per component**: `Name.tsx`, `Name.css`, `Name.stories.tsx`.
   CSS lives in `@layer able.components { … }` and is imported by the family
   stylesheet, never by the component.
3. **Build on `react-aria-components`** for anything interactive. Style its
   state attributes (`[data-hovered]`, `[data-pressed]`, `[data-focus-visible]`,
   `[data-selected]`, `[data-disabled]`, `[data-invalid]`), never `:hover` or
   `:focus`. Files that use hooks or React Aria start with `'use client';`.
4. **Follow the exemplars**: `src/react/button`, `field`, `switch`, `surface`,
   `layout`, `text`. Same prop vocabulary (`variant`, `tone`, `size` from
   `shared.ts`), same anatomy (`able-Name`, `able-Name-part`, data attributes),
   logical properties, explicit transitions on motion tokens, a
   `forced-colors` block, a visible focus ring, hit targets ≥ `--able-hit-target`.
5. **Both dials must hold.** Square and rounded, marketing and machine. Read
   `--able-radius-control`, `--able-radius-toggle`, `--able-expression`,
   `--able-press-scale`, `--able-label-*` instead of branching on the kit.
6. **Stories are the spec.** For each component: a default, every variant and
   state, a realistic composition, and at least one `play` journey that drives
   it by keyboard and asserts roles, names and focus. Story copy is real copy,
   never lorem ipsum. Stories must pass the a11y addon (`a11y.test: 'error'`).
7. **Doc comments are for users of the component**: what it is, when to use
   it, how it behaves. They become the docs page.
8. Icons: add a path to `src/react/icon/icons.ts` (24 grid, stroke only) with
   a targeted edit; never rewrite that file, others are editing it too.

## Changes other apps will see

Add a line to [`CHANGELOG.md`](CHANGELOG.md) for anything a consumer can
notice, marked **Breaking** if an existing page can look or compile differently.
Keep [`docs/ADOPTION.md`](docs/ADOPTION.md) true: `apps/tailwind` tests what it
promises. `tools/release.mjs` pushes only with `--push`. Publishing, to git or
npm, needs the owner's yes.

## Working alongside other agents

Several agents work in this checkout at once. Touch only the paths you were
given. Do not edit `package.json`, lockfiles, `tsconfig*`, `.storybook/`,
`src/engine`, `src/kit`, `src/tokens` or another family's files; if you need
a dependency, a token or a change in shared code, ask the coordinating thread
with `bb thread tell` and carry on with something else meanwhile. Do not
commit, and do not run `git stash`, `checkout` or `reset`. Before you report
done: typecheck, `vitest run`, build, and a Storybook build must all pass.
