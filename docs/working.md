# How Quotier Labs works

Quotier Labs keeps a local register of quotations and their PDFs. This guide explains what happens when you save a quotation, where to find the files, and how builds, backups and updates interact.

[Running the app](runbook.md) · [Building and publishing releases](release.md) · [Project overview](../README.md)

## 1. From a PDF to a quotation

Prepare the document in any tool that exports PDF. In Quotier Labs, select a customer and PDF, enter the quotation number, subject, issue date and amount, and save. Optional details include validity, follow-up date, category and notes.

- **Amounts** — Enter the grand total alone or provide a net amount and GST rate. The database stores money as integer minor units and GST rates in basis points. For example, 18% is 1,800 basis points. The record must balance after rounding. Reports use the recorded amounts. Check that they match the PDF before sending.
- **Identity** — A number is unique within a company, ignoring letter case. A quotation belongs to a customer in that same company. A version field helps detect conflicting edits.
- **Status** — New quotations start as Draft. You mark them Sent, Accepted, Rejected or Cancelled. Replacing a PDF retains the status. A follow-up date helps organize work and does not change the status.
- **Correspondence** — Sending the PDF to the customer remains a separate action. Marking a quotation Sent records that action. Acceptance records the customer’s decision. Payments are outside the quotation workflow.

### What the app writes

The React interface calls the Go backend through Wails. Go validates inputs, checks ownership and coordinates the SQLite record with the managed file. The list and reports can read the records without opening every PDF.

```text
<data root>/
  db/
    quotierlabs.sqlite3
  assets/
    quotations/
      <company-id>/<quotation-id>/<generated-id>_<sha256>.pdf
```

1. The app checks the selected file, including its PDF structure and 25 MiB limit. It calculates a SHA-256 digest and generates a new storage key.
2. It writes a managed copy below the assets root. SQLite stores the key and original filename with the quotation. Two customers can both supply a file named `estimate.pdf` without a collision.
3. If the database write fails, the app attempts to remove the new copy. For a replacement, it commits the new reference first, then removes the previous file. Startup retries cleanup of unreferenced managed files.
4. When the app reads a managed PDF, it checks the digest. If a PDF is missing or damaged, replace it from a known good original or restore a verified backup. Do not rename files inside the assets folder.

The original PDF can be moved after saving. Deleting a quotation removes its managed PDF from the active set. Replacement keeps one current PDF. Keep your own revision archive if you need every proposal sent to a customer. Older backups may still contain previous copies.

The setup completion screen shows your company logo if you selected one. In **Company Settings → Company Information**, upload, replace or remove the logo. Review the circular preview and choose **Save Changes** to keep the change or **Cancel** to restore the saved logo.

Company images such as logos and stamps are validated and copied into the assets root. The database records an `asset:` reference using the generated filename. Copying the database alone leaves those references and PDFs without their files.

### What the numbers mean

Dashboard and Analytics use the recorded issue date and current status. A status change can therefore change the results for the original issue period. The figures describe quotations, not billed revenue or cash received.

| Measure | Calculation |
| --- | --- |
| Quoted value | Sent + Accepted + Rejected totals. Draft and Cancelled are excluded. |
| Pending value | Sent quotations only |
| Accepted value | Accepted quotations only |
| Average quotation | Quoted value divided by the count of Sent, Accepted and Rejected quotations |
| Acceptance rate | Accepted count divided by Accepted plus Rejected count |
| Follow-ups | Draft or Sent quotations with a follow-up date |

For example, three accepted quotes, one rejection and two awaiting a response give a 75% acceptance rate. Four decisions count in the denominator. Without a decision there is no rate yet. Customer and quotation CSV exports are useful for analysis. CSV files contain no managed PDF copies.

## 2. Which version am I running?

Open **Settings → Updates** to see the version and channel. The scripts derive build information from Git and embed it in the executable. Tags created after compilation do not change an existing executable.

| How it was built | Example shown in Settings | Channel and profile |
| --- | --- | --- |
| `make dev` at tag `v1.4.0` | `1.4.0+dev.0.gabc123456789` | Development |
| `make build` or `make perf-size` three commits after that tag with local edits | `1.4.0+dev.3.gabc123456789.dirty` | Development |
| Unsigned or signed packaging at `v1.4.0-beta.1` | `1.4.0-beta.1` | Beta |
| Unsigned or signed packaging at `v1.4.0` | `1.4.0` | Production |

### Local builds

[build-info.sh](../scripts/lib/build-info.sh) uses the nearest reachable tag, removes the leading `v` and appends `+dev.<commit-count>.g<short-commit>`. Local changes visible to Git add `.dirty`. With no reachable tag, the base is `0.0.0`. Untracked files that Git ignores do not make a build dirty.

A local tag can supply the base number. For example, create a local beta tag and run `make dev` at that commit. Settings will include `-beta.1+dev.0.g…`, and the channel will still be development. Run the tagged packaging command and open the resulting app to test the actual beta profile. You can do this before pushing the tag.

`make dev` uses Vite and keeps debug information. `make build` embeds the production UI and compiles Go with the production build tag and stripped debug symbols. Both select the development identity. On Windows they share the same output filename. Close the running app before rebuilding. `make perf-size` runs the optimized build first and measures only that executable or the Mac app bundle. The report excludes old installers, other channels and profile data.

### Tagged packages

Both local packaging and GitHub Actions require a clean checkout at an exact supported tag. The workflow pins both native builds to the same commit and passes the selected tag explicitly. This matters when a stable tag and a beta tag point to the same commit. Signed builds require an annotated tag. The tag annotation and the platform signing certificates serve different purposes.

The executable includes the version, tag, commit, build time and channel. Windows file properties use four numeric parts, for example `1.4.0.1` for beta 1 and `1.4.0.0` for stable. On macOS the short bundle version is `1.4.0` and the build number is the Git commit count. Settings retains the full semantic version.

| Channel | Window and app name | Application ID |
| --- | --- | --- |
| Development | Quotier Labs Dev | `com.quotierlabs.QuotierLabs.Dev` |
| Beta | Quotier Labs Beta | `com.quotierlabs.QuotierLabs.Beta` |
| Production | Quotier Labs | `com.quotierlabs.QuotierLabs` |

**Signing controls the update method. The channel selects the data.** A local unsigned stable package opens the same production profile as a signed stable package for that OS account. A standalone Windows EXE also uses that profile. Installing a stable version does not automatically transfer beta records.

## 3. Where files live

The [path resolver](../internal/infrastructure/apppaths/paths.go) separates executable files from writable data. The data root in each table contains `db/quotierlabs.sqlite3` and `assets/`. Preferences are in `settings.json` under the configuration root. Logs use `quotierlabs.jsonl`. A runtime lock prevents two instances from using the same profile concurrently.

### Development on every platform

The launcher sets `QUOTIERLABS_DEV_ROOT` to the checkout. Each worktree has a separate ignored `.devdata/quotier-labs/` directory. Switching branches in one checkout reuses its directory.

```text
.devdata/quotier-labs/
  .quotier-devdata       marker required for a development reset
  data/                  SQLite database, PDFs and branding
  config/                application preferences
  state/                 recovery and update records
  logs/                  on Windows, grouped by account ID
  crashes/               startup and crash reports
  runtime/               instance lock
  cache/ and webview/    runtime caches
  backups/ and exports/  local destinations
  diagnostics/           optional performance recordings
  tmp/session-*/         temporary files for one run
```

On Windows, `make dev-open-data` opens the folder. Closing the app and running `make dev-reset` with confirmation deletes this checkout’s marked profile. Backups stored inside it are deleted too. Removing a Git worktree can discard its ignored data. Keep any important backup outside the checkout first.

### Windows

Replace `<name>` with `Quotier Labs` or `Quotier Labs Beta`. The repeated product name in the data path is intentional. The first directory is the vendor.

| Purpose | Location |
| --- | --- |
| Default per-user installation | `%LOCALAPPDATA%\Programs\<name>` |
| Business data | `%LOCALAPPDATA%\Quotier Labs\<name>\data` |
| Preferences | `%APPDATA%\Quotier Labs\<name>\config\settings.json` |
| State, logs, crashes and lock | `%LOCALAPPDATA%\Quotier Labs\<name>` under `state`, `logs`, `crashes` and `runtime` |
| Cache, temporary files and WebView2 | Same local root under `cache`, `cache\tmp` and `webview` |

For example, a stable installation stores the database at `%LOCALAPPDATA%\Quotier Labs\Quotier Labs\data\db\quotierlabs.sqlite3`. The installer creates a Start menu entry and offers a desktop shortcut. Uninstall removes package files and shortcuts while leaving the profile intact.

### macOS

Use the application ID from the channel table for `<id>`. The DMG contains a universal app for Intel and Apple silicon. Drag the bundle to Applications.

| Purpose | Location |
| --- | --- |
| App | `/Applications/Quotier Labs.app` or `/Applications/Quotier Labs Beta.app` |
| Data, preferences and state | `~/Library/Application Support/<id>/` under `data`, `config` and `state` |
| Runtime lock | `~/Library/Application Support/<id>/state/runtime/` |
| Logs and crash reports | `~/Library/Logs/<id>/` and its `crashes/` directory |
| Cache and temporary files | `~/Library/Caches/<id>/` with `webview/` and `tmp/` subdirectories |

Replacing or removing the app bundle leaves Application Support data in place. In Finder, use **Go → Go to Folder** to open a Library path.

### Linux

Linux is supported for development checks. The release workflow does not publish Linux packages. Development uses the checkout path above. The non-development resolver uses `quotier-labs` or `quotier-labs-beta` as the slug under each absolute XDG base.

| Base | Default when unset or relative | Contents under the slug |
| --- | --- | --- |
| `XDG_DATA_HOME` | `~/.local/share` | Database and assets |
| `XDG_CONFIG_HOME` | `~/.config` | Preferences |
| `XDG_STATE_HOME` | `~/.local/state` | State, logs and crashes |
| `XDG_CACHE_HOME` | `~/.cache` | Cache, WebView and temporary sessions |
| `XDG_RUNTIME_DIR` | Profile state directory plus `runtime/` | Instance lock |

## 4. Backup, recovery and storage growth

### What to keep

A backup ZIP contains a consistent SQLite snapshot, managed PDFs and images, metadata and a manifest of file hashes. The archive is **unencrypted**. Store it in a protected location, ideally on a second device. Logs, caches, local theme preferences and external exports are separate from the business backup.

SQLite uses write-ahead logging. Recent transactions may be in the adjacent WAL file while the app is open. Use the app's backup action instead of copying a live database or synchronizing individual profile files.

### Automatic backups

Enable automatic backups in Settings and choose a dedicated destination. While the app runs, the manager checks after about 30 seconds and then hourly. It needs an active company and an enabled destination. Settings records success or failure.

After a successful automatic backup, cleanup considers verified Quotier backup files in the chosen directory. It keeps the newest and prunes older archives beyond 12 copies, 30 days or 2 GiB combined. Keep long-term manual archives in a separate folder. Retention is separate from the maximum size of an individual archive.

### Restoring a profile

1. Choose **Restore from backup** during onboarding or **Restore from File** in Settings. Check the company, date and count in the confirmation dialog.
2. The app validates the ZIP structure, permitted paths, manifest, hashes, database and supported schema. It rejects unsafe or oversized archives.
3. After confirmation the database and managed assets are replaced together. Existing profiles normally receive a pre-restore archive under `state/restore-backups/`. Fresh profiles have no existing company to archive. Missing or damaged live PDFs can prevent a complete rollback ZIP, so the restore process also preserves the original database and asset generations.
4. The app closes. Reopen it and verify customers, a quotation, its PDF and the report totals. Restore replaces the current records. It cannot merge two businesses.

### Capacity planning

At 50 quotations per year and 2 MiB per PDF, the live files grow by about 100 MiB per year. At 10 MiB each, the same volume adds about 500 MiB. Count the original documents and each retained full backup separately when budgeting disk space.

The per-PDF limit is 25 MiB. A backup supports up to 4,096 members and 2 GiB of uncompressed content, including the database and archive metadata. With 10 MiB files, four years at this rate is close to the backup limit. Review backup size and test a restore periodically. Optimize oversized scans before attaching them.

## 5. Startup, migration and troubleshooting

Startup resolves the channel paths, prepares temporary storage, acquires the instance lock and checks any pending update. It opens SQLite, applies compatible migrations and initializes services. Temporary session files are cleaned on shutdown and stale sessions are checked at startup.

- **Existing data discovery** — An empty company profile can offer to import an older `quotierlabs.db` from known locations. Development checks the checkout root and `apps/desktop/`. Installed builds check the executable and working directories. The user chooses whether to import. The importer reads the source, stages a snapshot and managed images and records the choice. This is distinct from converting an unsupported schema.
- **Database upgrades** — The application embeds numbered Goose migrations. Before changing an existing compatible database, it checkpoints SQLite, checks disk space, stages the migration, checks integrity and foreign keys, then promotes the validated copy. The previous database is retained for rollback. A database snapshot alone does not contain managed PDFs.
- **Current compatibility** — The PDF schema uses migrations 001–005. A recognized development PDF schema 13 has a specific conversion to 5. The pre-PDF schema 12 is incompatible. An unexpected newer schema is rejected. Never edit the version number to force an upgrade. For valuable data, use the matching older build and arrange a supported migration. Reset only disposable development profiles.
- **Diagnostics** — Check the newest crash record for the failed startup stage and the application logs for context. Logs rotate at 10 MiB with a five-file rotation setting. Development and beta profiles support local performance recordings. Beta stores them in `state/diagnostics/`. Recording limits include 30 minutes and 50 MiB per session. Review any diagnostic export before sharing.

## 6. Distribution and updates

The [release workflow](../.github/workflows/release.yml) has two mutually exclusive modes. With `SIGNED_RELEASES_ENABLED` unset or `false`, a supported tag push publishes unsigned Windows and Mac downloads. With `true`, only a manual run for an existing annotated tag creates a signed draft. A failed signing step stops the release. See the [release guide](release.md) for exact commands and credentials.

**Development** builds disable update checks. **Beta** builds look for published beta prereleases. **Production** builds look for regular releases. Drafts are ignored. A newer version in another channel does not switch the profile.

**Unsigned packages** can check GitHub for a newer release and open its release page. Download the correct platform asset, verify its checksum, quit Quotier Labs and run the installer or replace the app. Automatic checks are optional. They do not silently install updates.

**Signed packages** embed an Ed25519 public key. The updater checks the signed manifest, application ID, channel, minimum source version, supported schema range and target platform. It validates the download size, SHA-256 digest and native package before installation. The Windows update uses an NSIS installer and macOS uses a signed PKG. The Mac DMG remains the manual installation option.

Before a signed installation, the updater requires a backup in `state/update-backups/` and writes `state/update-pending.json`. The new build checks the transaction at startup and records a healthy launch in `state/last-update-healthy.json`. If startup fails, retain the backup and crash report. Reinstalling an older executable alone cannot reverse database changes.

## 7. Implementation reference

| Concern | Source |
| --- | --- |
| App bootstrap and services | [Desktop entry point](../apps/desktop/main.go), [Wails handlers](../internal/transport/wails/) |
| Version, channel and native metadata | [Build information](../scripts/lib/build-info.sh), [native build script](../scripts/run-with-metadata.mjs), [application identity](../internal/infrastructure/appidentity/buildinfo.go) |
| Data and migrations | [Path resolution](../internal/infrastructure/apppaths/paths.go), [schema](../migrations/), [SQLite startup](../internal/infrastructure/sqlite/db.go) |
| PDFs and reports | [Managed PDF store](../internal/infrastructure/quotationpdf/store.go), [report calculations](../ui/src/features/analytics/report.ts) |
| Recovery and updates | [Backup service](../internal/application/backup/), [archive handling](../internal/infrastructure/backup/), [update service](../internal/application/update/service.go) |

For contributors, use separate worktrees for isolated profiles. Keep validation and storage in Go, regenerate Wails bindings after changing service contracts, and add migrations for released schemas. Test restore on a fresh profile before shipping storage changes.
