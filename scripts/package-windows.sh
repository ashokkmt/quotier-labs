#!/usr/bin/env bash
set -euo pipefail
export QL_RELEASE_BUILD=1
source "$(cd "$(dirname "$0")" && pwd)/lib/build-info.sh"
[[ "${OS:-}" == "Windows_NT" ]] || { echo "Windows installers must be built and signed on Windows." >&2; exit 1; }
: "${QUOTIER_WINDOWS_CERT_SHA1:?Set QUOTIER_WINDOWS_CERT_SHA1 to the Authenticode certificate thumbprint}"
command -v signtool >/dev/null || { echo "signtool is required." >&2; exit 1; }
command -v makensis >/dev/null || { echo "NSIS makensis is required." >&2; exit 1; }
node "$QL_ROOT/scripts/run-with-metadata.mjs" package
INSTALLER="$QL_ROOT/apps/desktop/build/bin/quotierlabs-amd64-installer.exe"
MSYS2_ARG_CONV_EXCL="*" signtool verify /pa /all /v "$(cygpath -w "$INSTALLER")"
mkdir -p "$QL_ROOT/release-artifacts"
cp "$INSTALLER" "$QL_ROOT/release-artifacts/quotier-labs-${QL_VERSION}-windows-amd64-installer.exe"
(cd "$QL_ROOT/release-artifacts" && sha256sum "quotier-labs-${QL_VERSION}-windows-amd64-installer.exe" > "quotier-labs-${QL_VERSION}-windows-amd64-installer.exe.sha256")
echo "Created signed Windows installer."
