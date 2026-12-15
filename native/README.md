# Native

The same kits that theme the web theme [Aluminium](https://github.com/lab255/aluminium)
apps. Everything here is a standalone Rust crate with a path dependency on an
Aluminium checkout beside this repository (`../aluminium` from the repository
root). Builds go to `$TMPDIR`, never into either checkout.

| Path | What it is |
|---|---|
| `kits/` | The six dial kits as Aluminium kit TOML. Generated; do not edit. |
| `aluminium-sample/` | An Aluminium app themed by those kits: a machine panel and a settings form, switched live by the two dials. |
| `kit-golden/` | Goldens that hold the TypeScript engine to Aluminium's `DesignKit` builder. |

## Where the web and native colours differ

Text, links, accent fills, their labels, and the hover and press washes are the
same to the last digit from the same kit. `src/tokens/aluminium.test.ts` in the
package holds them together.

`danger`, `warning`, `success` and `info` differ on purpose:

| | Aluminium | Web | Friendly product, light / dark |
|---|---|---|---|
| Text and glyphs | `danger` | `--able-color-danger-text` | `#C0151C` / `#FF8C7F` |
| Fills: buttons, badges | none | `--able-color-danger` | `#D63331` / `#FF7266` |

Aluminium has one token for each status, and solves it to be readable as text.
Used as a fill, that colour is too dark in light and washed out in dark, so the
web has a second token that keeps the status colour. The same test fails if
either side moves. When comparing a native screen with a web one, compare
Aluminium's `danger` with the web's `danger-text`.

The focus ring can also differ slightly: the web solves it on tinted rows too.

## Regenerate the kits

```sh
. ./env.sh
bun packages/design/scripts/export-kits.mjs           # writes native/kits/<language>-<purpose>.kit.toml
bun packages/design/scripts/export-kits.mjs --check   # fails if a file is stale
```

Each file is exactly `toAluminiumToml(kit)`. The sample compiles them in
(`include_str!`), so rebuild it after regenerating.

## Run the sample

```sh
cd native/aluminium-sample
export CARGO_TARGET_DIR="$TMPDIR/alu-sample-target"

cargo run --offline                        # open the window
cargo run --offline -- --check             # load, build and validate all six kits
ALUMINIUM_HEADLESS=1 cargo run --offline   # build the UI with no window, then exit
cargo test --offline                       # kit checks and the headless UI tests
cargo run --offline --example capture -- "$TMPDIR/alu-sample-shots"   # PNG per kit, light and dark
```

`--check` reads each file with `DesignKit::from_toml`, checks that
`to_toml` writes it back byte for byte, builds it, and prints every
`validate_for` warning for macOS, Windows and Linux. It exits non-zero on a
contrast failure or a file that does not round-trip.

Opening the window (and `capture`, which renders the window's own content
view in process) needs a normal desktop session: inside the macOS command
sandbox AppKit cannot start. `--check`, the headless run and the tests work
anywhere.

## Run the golden checks

```sh
native/kit-golden/verify-toml.sh   # TypeScript-written TOML reads back as the same kits in Rust
native/kit-golden/regen.sh         # regenerate packages/design/src/engine/__golden__/kits.json
node_modules/.bin/vitest run packages/design/src/engine   # the TypeScript side of the same goldens
```
