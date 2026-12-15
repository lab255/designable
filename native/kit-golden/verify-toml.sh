#!/bin/sh
# TOML round trip: the TypeScript engine writes every golden kit as TOML
# (toAluminiumToml), then Aluminium reads each back (DesignKit::from_toml)
# and checks it equals its own kit and builds the same theme.
set -eu
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
export CARGO_TARGET_DIR="${CARGO_TARGET_DIR:-${TMPDIR:-/tmp}/alu-golden-target}"
dir="$(mktemp -d "${TMPDIR:-/tmp}/ts-toml.XXXXXX")"
(cd "$root" && bun native/kit-golden/emit-ts-toml.ts "$dir")
cargo run --quiet --offline --manifest-path "$here/Cargo.toml" -- verify-toml "$dir"
