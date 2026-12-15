# Source this in sandboxed shells: keeps tool caches inside the repo (gitignored).
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")" && pwd)"
export BUN_INSTALL_CACHE_DIR="$ROOT/.cache/bun"
export BUN_TMPDIR="$ROOT/.cache/bun-tmp"
export PLAYWRIGHT_BROWSERS_PATH="$ROOT/.cache/ms-playwright"
export npm_config_cache="$ROOT/.cache/npm"
export NEXT_TELEMETRY_DISABLED=1
export STORYBOOK_DISABLE_TELEMETRY=1
mkdir -p "$BUN_TMPDIR"
export ABLE_CHROMIUM="$HOME/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell"
