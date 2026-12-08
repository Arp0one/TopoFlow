#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
if [[ -x .runtime/node/bin/node ]]; then
  export PATH="$PWD/.runtime/node/bin:$PATH"
fi
if ! command -v node >/dev/null; then
  echo 'TopoFlow requires Node.js 22.13 or later.' >&2
  echo 'Install Node.js, then run ./start.sh again.' >&2
  exit 1
fi
if [[ ! -d node_modules ]]; then
  if ! command -v npm >/dev/null; then
    echo 'Dependencies are not installed and npm cannot be found.' >&2
    echo 'Install Node.js with npm, then run ./start.sh again.' >&2
    exit 1
  fi
  npm ci
fi
# The local runtime ships Node without npm: Vite is then started directly.
if command -v npm >/dev/null; then
  exec npm run dev -- "$@"
fi
exec node node_modules/vite/bin/vite.js --host 127.0.0.1 "$@"
