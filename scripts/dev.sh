#!/usr/bin/env bash
set -euo pipefail
unset QL_RELEASE_BUILD QL_UNSIGNED_RELEASE_BUILD
source "$(cd "$(dirname "$0")" && pwd)/lib/build-info.sh"
cd "$QL_ROOT"
export QUOTIERLABS_DEV_ROOT="$QL_ROOT"
export WAILS_BIN="${WAILS_BIN:-wails3}"
[[ "$(go env CGO_ENABLED)" == 1 ]] || { echo "SQLite requires CGO and a C compiler." >&2; exit 1; }
case "${1:-dev}" in
  run) exec ./apps/desktop/build/bin/quotierlabs ;;
  dev) exec "$WAILS_BIN" dev -config apps/desktop/dev.yml ;;
  generate) exec "$WAILS_BIN" generate bindings -ts -i -d ui/bindings ./apps/desktop ;;
  build)
    bash "$0" generate
    npm --prefix ui run build
    exec node scripts/run-with-metadata.mjs build ;;
  *) echo "Usage: dev.sh [dev|build|generate]" >&2; exit 2 ;;
esac
