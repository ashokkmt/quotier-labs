#!/usr/bin/env bash
set -euo pipefail
unset QL_RELEASE_BUILD QL_UNSIGNED_RELEASE_BUILD QL_METADATA_VERSION
source "$(cd "$(dirname "$0")" && pwd)/lib/build-info.sh"
export QUOTIERLABS_DEV_ROOT="$QL_ROOT"
cd "$QL_ROOT"
WAILS_BIN="${WAILS_BIN:-$(command -v wails 2>/dev/null || true)}"
if [[ -z "$WAILS_BIN" ]]; then
  bin="$(go env GOBIN)"
  WAILS_BIN="${bin:-$(go env GOPATH)/bin}/wails"
fi
[[ -x "$WAILS_BIN" ]] || { echo "Wails CLI is not installed. Run: go install github.com/wailsapp/wails/v2/cmd/wails@v2.15.0" >&2; exit 1; }
[[ "$(go env CGO_ENABLED)" == 1 ]] || { echo "SQLite requires CGO. Install a C compiler and enable CGO_ENABLED=1." >&2; exit 1; }
case "${1:-dev}" in
  dev) set -- dev ;;
  build) set -- build -clean -trimpath ;;
  generate) cd apps/desktop; exec "$WAILS_BIN" generate module ;;
  *) echo "Usage: dev.sh [dev|build|generate]" >&2; exit 2 ;;
esac
if [[ "$(uname -s)" == Linux ]] && pkg-config --exists webkit2gtk-4.1; then
  set -- "$@" -tags webkit2_41
fi
exec node scripts/run-with-metadata.mjs "$WAILS_BIN" "$@" -ldflags "$QL_LDFLAGS"
