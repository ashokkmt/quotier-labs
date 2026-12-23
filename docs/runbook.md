# Running Quotier Labs

## First run

Install Git, GNU Make, Go matching [go.mod](../go.mod) or newer, Node.js 24 with npm, and a native C compiler for SQLite. Put Go's binary directory (`go env GOPATH` plus `/bin` by default) on PATH.

| Platform | Additional requirements |
| --- | --- |
| Windows | Git for Windows with Bash, native Make, WebView2 and MinGW-w64 GCC. For MSYS2 UCRT64 add `C:\msys64\ucrt64\bin` to PATH. Use native Windows Go and Node in PowerShell. |
| macOS | Xcode Command Line Tools (`xcode-select --install`). |
| Ubuntu 24.04 | Graphical desktop and `sudo apt install build-essential pkg-config libgtk-4-dev libwebkitgtk-6.0-dev ripgrep`. |

Run from the checkout containing the Makefile.

```sh
go install github.com/wailsapp/wails/v3/cmd/wails3@v3.1.0
wails3 version
go env CGO_ENABLED
make setup
make dev
```

Expect `v3.1.0` and `1`. Setup downloads dependencies and builds the embedded UI. Repeat after lockfile changes. Development starts Vite on port 9245, regenerates bindings and opens the desktop window. Use the desktop window for file operations. Close it and stop the watcher with Ctrl+C before rebuilding or resetting.

## Common commands

| Command | Purpose |
| --- | --- |
| `make generate` | Refresh TypeScript bindings after changing Go services. Review and commit the resulting changes. |
| `make test` | Run Go tests with race detection and UI tests. |
| `make check-runtime-paths` | Check storage paths with ripgrep. |
| `npm --prefix ui run lint` | Check UI code and formatting. |
| `make build` | Build the current platform under `apps/desktop/build/bin/` using the development profile. |
| `make perf-size` | Rebuild with production flags and measure only the current executable or Mac bundle. Writes `artifact-sizes.json`. |
| `make dev-open-data` | Open the current development profile in Windows Explorer. |

Close the dev app before measuring. Run `make perf-size` directly, even after `make dev`. It runs `make build` first, strips debug symbols and ignores installers or other files in the output directory. The optimized executable still uses the development identity. See [How Quotier Labs works](working.md) for the version and storage rules.

For a built Windows app, run `node scripts/bash.mjs scripts/dev.sh run` after `make build`. On macOS open `apps/desktop/build/bin/Quotier Labs Dev.app`. See [releases](release.md) for installers.

## Local data and reset

Each checkout has its own ignored `.devdata/quotier-labs/` directory. With the checkout at `D:\projects\quotier-labs`, the profile is `D:\projects\quotier-labs\.devdata\quotier-labs`.

| Inside the profile | Contents |
| --- | --- |
| `data/db/quotierlabs.sqlite3` | Customers, company, settings, quotations and file references |
| `data/assets/` | PDFs and managed images |
| `logs/`, `crashes/` | Runtime logs and startup reports. Windows logs are grouped by account. |
| `backups/`, `exports/` | Default development destinations |
| `config/`, `state/`, `runtime/`, `tmp/`, `cache/`, `webview/` | Preferences, recovery state, locks and temporary files |

**Reset only disposable development data.** Close the app, run `make dev-reset`, type `DELETE` and run `make dev`. The reset requires the app's marker and removes the whole development profile, including PDFs and backups inside it. External backups, other checkouts and installed profiles stay separate.

For installed profile paths on Windows and macOS, see [How Quotier Labs works](working.md).

## Backup and restore

1. In Settings, create a backup ZIP or enable automatic backups in a dedicated folder. Keep a copy on a protected second drive. Backup ZIPs are unencrypted.
2. To recover, select **Restore from backup** during setup or **Restore from File** in Settings. Confirm the source and replacement, reopen the app and check a quotation and its PDF.
3. Use the [storage and recovery guide](working.md) for managed file locations, retention and size limits. A CSV export omits PDFs.

## Troubleshooting

- **Exit status 1 after bindings** — Read the newest file in `crashes/` and check `logs/`. The pre-PDF schema 12 cannot open in the consolidated schema 5 build. Reset disposable development data as above. For real records use the matching older app and arrange a migration before upgrading.
- **Missing UI or stale dependencies** — Run `make setup`, then `make dev`. Check `wails3 version` and `gcc --version` on Windows.
- **Reset fails** — Close the desktop app and WebView processes for this checkout. Check the reported path and permissions. If the marker is missing, verify the profile location before taking any further action.
