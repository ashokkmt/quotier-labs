# Quotier Labs

Quotier Labs is an offline desktop application for managing PDF quotations, customers and business profiles.

## Tech Stack
- **Frontend:** React + TypeScript + Vite + Tailwind CSS + shadcn/ui
- **Backend:** Go (Domain/Application layer) + SQLite + Wails (Transport)
- **Quotation files** are managed locally and included in backups.
- **Architecture:** Clean Architecture principles

## Folder Structure

```text
/
├── apps/
│   └── desktop/           # Wails application entry point and build configurations
│       ├── main.go        # App bootstrap and Wails integration
│       └── build/         # Wails target output (App icons, compiled binaries)
├── internal/              # Go backend adhering to Clean Architecture
│   ├── application/       # Application logic, use cases, orchestration, and DTOs
│   ├── domain/            # Core entities, value objects, business logic, and repository interfaces
│   ├── infrastructure/    # SQLite repositories, PDF storage, and CSV IO
│   └── transport/wails/   # Wails transport handlers
├── ui/                    # React frontend
│   ├── src/
│   │   ├── components/    # Reusable shadcn/ui and custom primitives
│   │   ├── features/      # Feature-based module grouping (e.g., quotations, customers, settings)
│   │   ├── lib/           # Utility functions
│   │   └── App.tsx        # React application root & routing
├── migrations/            # SQLite schema migration scripts (Goose)
├── docs/                  # Release runbooks and general technical reference
├── plans/                 # Product plans, migration phases, worklog, and bug-fix plans
└── scripts/               # Automation scripts for packaging and release
```

## How It Works

Quotier Labs relies on **Wails** to act as a bridge between a fast, modern React frontend and a highly concurrent, memory-safe Go backend. 
- The **Frontend** calculates UI advisory states (for fast responsiveness) and uses Zod to validate input before delegating requests.
- The **Backend** is the absolute source of truth. It receives IPC calls from the frontend, validates inputs rigorously via Domain-driven rules, coordinates with the SQLite local database, and returns normalized DTOs.
- **PDF quotations** retain the original file. Enter a final total or a net amount and GST, then update the status manually.

## Development Guide

### First run on Windows, macOS or Linux

Use a Git checkout and run commands from the repository root. Install **Git**, **GNU Make**,
**Go 1.26.0 or newer**, **Node.js 22.13+ or 24 LTS** with npm, and a native C compiler.
SQLite uses CGO. Check that `go env CGO_ENABLED` prints `1`.

| Host | Native requirements |
| --- | --- |
| Windows | Use PowerShell, Command Prompt or Git Bash with **Git for Windows** (including Bash), native GNU Make (`make.exe`), WebView2 Runtime and MinGW-w64 GCC. For MSYS2 UCRT64, put `C:\msys64\ucrt64\bin` on PATH and check `gcc --version`. Use Windows builds of Go and Node. The launcher selects Git Bash even when Windows exposes WSL as `bash.exe`. |
| macOS | Requires macOS 12 or newer. Install Xcode Command Line Tools with `xcode-select --install`. They provide Clang and Make. Use the system Bash. |
| Linux | Use a graphical session with Bash, GCC, Make, pkg-config, GTK 4 and WebKitGTK development headers. On Ubuntu 24.04 install `sudo apt install build-essential pkg-config libgtk-4-dev libwebkitgtk-6.0-dev`. |

Install the pinned Wails CLI and add the Go binary directory (`go env GOBIN`, or the `bin`
directory under `go env GOPATH` when empty) to PATH. Reopen the terminal after changing PATH.

```sh
go install github.com/wailsapp/wails/v3/cmd/wails3@v3.1.0
wails3 doctor
make setup
make dev
```

Resolve missing native dependencies reported by `wails3 doctor` before launching.
`make setup` runs these commands in order. You can also run them individually to isolate a failure.

```sh
go mod download
npm --prefix ui ci
npm --prefix ui run build
```

`npm ci` installs the locked versions and replaces the existing `ui/node_modules`.
The UI build type-checks the frontend and creates `ui/dist/index.html`. Go embeds
`ui/dist` through `ui/embed.go`, even during development. A missing directory can cause
`pattern all:dist: no matching files found`. The generated Wails bindings are checked in.

### Daily development

Run **`make dev`**. It installs the UI dependencies if Vite is missing and builds the UI if
`ui/dist/index.html` is absent. Rerun `make setup` after dependency changes. Wails starts
Vite with hot reload and opens the desktop window. The first native SQLite compilation
can take several minutes. Stop Wails with Ctrl+C before running tests, generating bindings
or starting another build. Windows builds create and remove a temporary `.syso` file
that a concurrent Go test can try to read.

The launcher derives a development version from Git, sets `QUOTIERLABS_DEV_ROOT` to the
repository, and disables updates. Running `wails3 dev` directly skips this configuration.
The application creates the SQLite database and applies embedded migrations at startup.
No database server or separate migration command is required.

The development baseline has five migrations for companies, settings, customers, numbering and PDF quotations. On first launch, a Phase 4 database (version 13) is copied into this schema. Only those five business tables are imported. Managed files stay in place and the original database is kept as a rollback copy. Use the matching older build for pre-PDF development data.

Development data lives under the ignored `.devdata/quotier-labs/` directory. Windows keeps private development logs in `logs/<user SID>/`.
Use `make dev-open-data` to inspect it. To **delete development data**, close the app, run
`make dev-reset` and type `DELETE`. The reset checks for the development marker.
For unattended resets only, `make dev-reset CONFIRM=1` skips the prompt.

### Make targets and scripts

Paths in the script column are relative to `scripts/`. The last group handles native
distribution. Local development on all three systems needs no signing credentials.
The manual [Desktop development check](.github/workflows/desktop-check.yml) runs setup,
tests, a local build and a size report on Windows, macOS and Linux without publishing artifacts.

| Command or caller | Script | What it does and when to use it |
| --- | --- | --- |
| `make setup` | Makefile only | Download Go modules, install locked UI dependencies and build the embedded assets on a new checkout. |
| `make prepare` | Makefile only | Fill in missing Vite or UI output before local development, builds, generation, tests and lint. |
| Make shell targets | `bash.mjs` | Run shell scripts with Git Bash on Windows or Bash on Unix so the same recipes work across hosts. |
| `make dev` | `dev.sh` | Start the desktop app with hot reload and isolated development data. |
| `make build` | `dev.sh build` | Compile a local development app in `apps/desktop/build/bin/` for testing without Vite. |
| `make generate` | `dev.sh generate` | Regenerate TypeScript bindings in `ui/bindings/` after changing Go handlers or exported DTOs. |
| `make dev-open-data` | Makefile only | Open the development folder in Explorer, Finder or a Linux file manager (requires `xdg-open`). |
| `make dev-reset` | `dev-reset.sh` | Remove marker-owned development data to test first launch again. |
| `make test` | Makefile only | Run Go tests with race detection and the Vitest suite before committing. |
| `make check-runtime-paths` | `check-runtime-paths.sh` | Use ripgrep (`rg`) to detect code bypassing the central storage paths. |
| `make lint` | `check-runtime-paths.sh` and Makefile | Check runtime paths, run golangci-lint and check UI lint and formatting. |
| `make perf-bench` | Makefile only | Measure quotation PDF validation time and allocations. |
| `make perf-size` | `perf/report-size.mjs` | After `make build`, report binary sizes in `artifact-sizes.json`. |
| Local and release builds | `lib/build-info.sh` | Derive Git version, channel, app identity and Go linker flags. Validate release tags and clean trees. |
| Wails builds and dev | `run-with-metadata.mjs` | Build with Wails v3 resources and Git metadata without editing tracked templates. |
| `make release` | `build-release.sh` | Test a clean signed-release checkout and dispatch packaging on its native host. |
| Signed macOS build | `package-macos.sh` | Sign and notarize a universal DMG for installation and PKG for updates. |
| Signed Windows build | `package-windows.sh` | Build and verify a signed per-user NSIS installer. |
| Windows packaging and NSIS | `windows-sign.cmd` | Run SignTool to sign, timestamp and verify Windows binaries. |
| `make unsigned-release-macos` | `package-unsigned-macos.sh` | Test a tagged checkout and create an unsigned app and DMG on macOS. |
| `make unsigned-release-windows` | `package-unsigned-windows.sh` | Test a tagged checkout and create an unsigned EXE and NSIS installer on Windows. |
| After collecting signed artifacts | `finalize-release.sh` | Validate release inputs, invoke the manifest generator and checksum the metadata. |
| Called by finalization | `generate-update-manifest.mjs` | Hash packages, record supported platforms and schema versions, and sign the update manifest with Ed25519. |

### Local performance diagnostics

Development and beta builds include an explicit, local-only recording in **Settings → Developer diagnostics**. Start a recording before reproducing a CPU, memory, PDF preview, or user interface responsiveness issue, then stop it to save a bounded report under `diagnostics/`. The report has timestamped resource samples, allowlisted operation timings, and aggregated frame timing—never quotation contents, customer data, document IDs, SQL, paths, or telemetry uploads.

Development builds also expose bounded CPU (30 seconds), heap, goroutine, and trace (5 seconds) captures while a recording is active. Use `go tool pprof <profile>` or `go tool trace <trace.out>` outside the app. Beta builds deliberately offer recording plus heap/goroutine snapshots only; production keeps the existing user-initiated logs/crash export and does not sample continuously.

On macOS, the in-app report intentionally omits native process-tree CPU/RSS/FD/I/O counters to keep
the embedded WebKit host stable; its Go and frontend measurements remain available. Use Instruments
for native/WebKit memory or CPU investigation.

See [performance workflows](scripts/perf/README.md). The report-only baselines are available through:

```bash
make perf-bench
make perf-size                 # after a local build has produced apps/desktop/build/bin
```

## Building and releases

A local development build is `make build`; it uses development identity/data and cannot self-update.

### Versioning

Git annotated tags are the only release-version source. Do not edit version literals in Go or the Settings UI and never move an existing release tag.

```bash
# Beta after v1.3.0-beta.1
git status                       # must be clean
git tag -s v1.3.0-beta.2 -m "Quotier Labs v1.3.0-beta.2"
git push origin v1.3.0-beta.2

# Stable release
git tag -s v1.3.0 -m "Quotier Labs v1.3.0"
git push origin v1.3.0
```

Use `-a` instead of `-s` only when GPG tag signing is not configured; release scripts reject lightweight tags. `v1.3.0-beta.1` remains the version of its existing commit. New work needs a new tag.

Development versions look like `1.3.0-beta.1+dev.4.gabc123.dirty`. A tagged release reports the exact tag version in Settings, backups, logs, manifests, and updater comparisons.

### Required release credentials

The project cannot create or store your signing credentials. Configure these outside Git:

- `QUOTIER_UPDATE_PUBLIC_KEY`: base64 of the raw 32-byte Ed25519 public key; injected into signed beta/production builds.
- `QUOTIER_UPDATE_PRIVATE_KEY_FILE`: protected Ed25519 PEM private key used only while finalizing release metadata.
- macOS: `APPLE_DEVELOPER_ID_APPLICATION`, `APPLE_DEVELOPER_ID_INSTALLER`, and an `APPLE_NOTARY_PROFILE` created with `xcrun notarytool store-credentials`.
- Windows: `QUOTIER_WINDOWS_CERT_SHA1` for an installed Authenticode certificate and optionally `QUOTIER_WINDOWS_TIMESTAMP_URL`.

Generate the update key once, back it up securely, and never commit it:

```bash
openssl genpkey -algorithm Ed25519 -out quotier-update-private.pem
openssl pkey -in quotier-update-private.pem -pubout -outform DER \
  | tail -c 32 | base64
```

Losing this private key prevents existing installations from trusting a replacement unless a key-rotation release was signed first.

### Native signed artifacts

The signed GitHub Actions workflow is currently parked as
`.github/workflows/release.yml.disabled`. GitHub will not execute a file with that suffix. Keep it
disabled until the Apple and Windows signing credentials in `docs/release-steps.md` are ready;
then rename it back to `release.yml` before creating the release tag.

Release builds must run on the target OS. They reject a dirty tree and require `HEAD` to have an exact annotated SemVer tag.

```bash
QUOTIER_UPDATE_PUBLIC_KEY='base64-public-key' make release
```

The release target calls the matching native script. For direct invocation, run `make setup` first and export the public key in Bash.

```bash
./scripts/package-macos.sh
./scripts/package-windows.sh
```

They produce signed/checksummed artifacts in `release-artifacts/`. macOS output is a hardened, signed, notarized, stapled universal DMG for manual installation plus a signed/notarized PKG for native update handoff. Windows output is a per-user NSIS installer with a default Start Menu shortcut, optional desktop shortcut, signed app/uninstaller/installer, and preserved AppData on uninstall. Linux distribution is deferred and is not part of the release pipeline.

After native artifacts are collected in one `release-artifacts/` directory, sign the update manifest:

```bash
QUOTIER_UPDATE_PRIVATE_KEY_FILE=/secure/quotier-update-private.pem \
QUOTIER_UPDATE_PUBLIC_KEY='base64-public-key' \
QUOTIER_MINIMUM_SOURCE_VERSION='1.3.0-beta.1' \
QUOTIER_MINIMUM_DB_SCHEMA='10' \
./scripts/finalize-release.sh
```

When enabled, the GitHub `Signed desktop release` workflow builds on native macOS and Windows runners for a pushed tag, creates a CycloneDX SBOM and provenance attestations, and opens a draft GitHub Release. Configure the repository secrets and variables listed in [`docs/release-steps.md`](docs/release-steps.md) before pushing a release tag. Review the draft and clean-machine evidence before publishing it. Update discovery only sees published releases.

### Native unsigned artifacts (temporary distribution path)

Until signing certificates are available, build independently on each target OS from an exact,
annotated SemVer tag and clean worktree:

```bash
# macOS
./scripts/package-unsigned-macos.sh

# Windows, from Git Bash
./scripts/package-unsigned-windows.sh
```

Outputs are isolated under `local-release-artifacts/`, so these scripts cannot overwrite the
signed pipeline's `release-artifacts/`. The macOS script produces an `.app` and `.dmg`; the Windows
script produces the standalone app `.exe` and per-user NSIS installer `.exe`. These packages are
versioned release builds but are neither notarized nor code-signed. Follow
[`docs/release-without-sign.md`](docs/release-without-sign.md) for prerequisites, publishing,
checksums, OS warning instructions, manual upgrades, and later migration to signed releases.

For CI, export the Developer ID Application and Developer ID Installer identities separately as `MAC_CERT_P12_B64`/`MAC_CERT_PASSWORD` and `MAC_INSTALLER_CERT_P12_B64`/`MAC_INSTALLER_CERT_PASSWORD`. Beta and production have distinct app IDs and data roots; the signed update manifest is channel-bound, so moving from beta to production is an explicit install plus verified backup/import rather than an automatic in-place channel switch.

### In-app updates and migrations

Signed beta/production builds with the embedded update public key enable verified in-app download
and installer handoff. Unsigned tagged builds use a separate notification-only mode: they may check
published GitHub Releases and open the selected release page, but they never download or execute a
package inside the app. Development builds show “Development build — updates disabled.” Settings
lets the user opt into a maximum once-per-24-hour check.

Every update asset is accepted only after its Ed25519 manifest signature, exact size/SHA-256, platform/package match, channel/SemVer rules, and native package signature/structure pass. The old app creates a verified rollback backup before installation. On next launch, pending SQLite migrations run against a staged consistent database copy; integrity and foreign-key checks must pass before it replaces the live generation. Preferences, quotations, assets, and external backups are outside the immutable installed application and remain in the same channel-specific data root.

An update that adds migration `011` needs no special old-app code: ship cumulative embedded migrations `001..011`, set the update manifest schema target through the release script, and test upgrades from every supported older version before publishing. Never edit an already released migration.

### Installed data and uninstall behavior

Installed builds use OS-native per-user data/config/state/log/cache roots. Beta and production are isolated. Application files are immutable; no runtime database, log, backup, or export depends on the launch working directory. Default uninstall removes package-owned application files and launcher registration but preserves quotations, assets, settings, and backups so reinstall/upgrade can rediscover them. User exports and manually selected backups always remain user-owned.

Before publishing, install each artifact on a clean supported machine, launch from the native application list with an arbitrary read-only working directory, exercise backup/restore/PDF, upgrade from the oldest supported release, verify signatures and version identity, uninstall, reinstall, and confirm preserved data.
