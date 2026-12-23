#!/usr/bin/env bash
set -euo pipefail

[[ "$(uname -s)" == "Darwin" ]] || { echo "Run this script on macOS." >&2; exit 1; }
export QL_UNSIGNED_RELEASE_BUILD=1
unset QUOTIER_UPDATE_PUBLIC_KEY
source "$(cd "$(dirname "$0")" && pwd)/lib/build-info.sh"

command -v hdiutil >/dev/null || { echo "hdiutil is required." >&2; exit 1; }

echo "Testing tagged source for $QL_VERSION..."
(cd "$QL_ROOT/ui" && npm ci && npm test && npm run build)
(cd "$QL_ROOT" && go test ./...)

node "$QL_ROOT/scripts/run-with-metadata.mjs" package

APP_PATH="$QL_ROOT/apps/desktop/build/bin/$QL_NAME.app"
[[ -x "$APP_PATH/Contents/MacOS/quotierlabs" ]] || { echo "Wails did not produce an app bundle." >&2; exit 1; }

OUT="$QL_ROOT/local-release-artifacts/macos"
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT
mkdir -p "$OUT"
rm -rf "$OUT/$QL_NAME.app"
cp -R "$APP_PATH" "$OUT/$QL_NAME.app"
cp -R "$APP_PATH" "$STAGE/$QL_NAME.app"
ln -s /Applications "$STAGE/Applications"

DMG="$OUT/quotier-labs-${QL_VERSION}-macos-universal-unsigned.dmg"
hdiutil create -volname "$QL_NAME" -srcfolder "$STAGE" -ov -format UDZO "$DMG"
(cd "$OUT" && shasum -a 256 "${DMG##*/}" > "$DMG.sha256")

echo "Created unsigned local macOS artifacts:"
echo "  $OUT/$QL_NAME.app"
echo "  $DMG"
echo "Gatekeeper will warn on other Macs because these artifacts are not signed or notarized."
