#!/bin/sh
# Regenerate packages/design/src/engine/__golden__/kits.json from Aluminium's
# own DesignKit::build_for. Needs the aluminium checkout as a sibling of this
# repository (../aluminium from the repository root; see Cargo.toml).
set -eu
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
export CARGO_TARGET_DIR="${CARGO_TARGET_DIR:-${TMPDIR:-/tmp}/alu-golden-target}"
out="$root/packages/design/src/engine/__golden__/kits.json"
tmp="$(mktemp "${TMPDIR:-/tmp}/kits.json.XXXXXX")"
cargo run --quiet --offline --manifest-path "$here/Cargo.toml" -- emit > "$tmp"
mv "$tmp" "$out"
echo "wrote $out"
