# WORKLOG

## Entries

### 2026-12-24T06:59:55Z — Clarify worklog and changelog responsibilities

- Outcome — Documented when to write release notes and identified the existing internal worklog.
- Files — AGENTS.md and plans/WORKLOG.md.
- Validation — Compared the rules with CHANGELOG.md, docs/release.md and the tag extraction step in .github/workflows/release.yml. Documentation only.
- Follow-ups — The local worklog is ignored by Git.


## 2026-09-01 — Fix Windows test failures on v1.3.0-beta.3 (resource lifecycles + Windows file privacy)

### Symptoms (Windows suite)

1. `TestDiscoverImportAndSkipLegacyDevelopmentDatabase` (backend/infrastructure/legacydata) — `t.TempDir()`
   cleanup failed: `.devdata/quotier-labs/data/db/quotierlabs.sqlite3` was "being used by another process".
2. `TestRotatingSinkBoundsAndProtectsFiles` (backend/infrastructure/logging) — the private-permission
   assertion failed, and TempDir cleanup failed because `quotierlabs.jsonl` was still open.

### Audit findings

**1. legacydata test — leaked DB handles (test hygiene bug, Windows-only symptom).**
The test opened `targetDB` (service DB) and `imported` (post-import verification DB) via
`appsqlite.NewDB` but never closed their underlying `*sql.DB` handles. On Windows an open SQLite
handle blocks file deletion, so `RemoveAll` failed. On POSIX the leak was silently tolerated
(unlink works on open files), which is why the failure only appeared on Windows. `Import()`
intentionally closes the shared DB handle mid-swap so the file can be renamed (required on
Windows); the handler quits the app after a successful import, so that part of the lifecycle is
by design.

**2. logging — two genuine issues:**

- *File-descriptor lifecycle gap (production bug):* `rotatingSink` had no `Close` and nothing in
  the DI graph could release the log file handle. The app only ever called `zap.Logger.Sync()`,
  so the FD stayed open until process exit. Closing it explicitly at shutdown is required for
  correct cleanup semantics on Windows (and lets external tooling rotate/purge logs safely).
- *Windows file privacy (platform semantics):* the assertion `info.Mode().Perm()&0077 == 0` checks
  POSIX mode bits that do not exist on Windows — Go reports `0666` for any writable file there,
  and access is governed by NTFS ACLs, so the `0600` create mode alone was a no-op guarantee.

**3. Related audit results (no action needed):** AutoBackup goroutine lifecycle is clean
(WaitGroup + cancel + `Wait` in `Stop()`); diagnostics manager closes its ring buffers on
`Shutdown()`; instance lock has a deferred `Close()`; SQLite staged migration closes all
connections it opens.

### Fixes

- `backend/infrastructure/logging/zap.go`
  - Renamed the sink to exported `logging.Sink` with `Write`/`Sync`/`Close`. `Close` is
    mutex-guarded and idempotent; `Sync` is a no-op after close (so deferred shutdown Syncs don't
    error); `Write` on a closed sink returns an error instead of panicking.
  - New `openPrivateLogFile` helper used for both initial open and post-rotation reopen: creates
    with mode `0600`, tightens pre-existing files with `Chmod(0600)` (upgrades loose files made by
    older versions), and applies platform privacy enforcement.
  - Wiring restructured: `NewSink(paths)` owns the log file lifecycle; `NewLogger(sink, build)`
    keeps its original signature.
- `backend/infrastructure/logging/sink_windows.go` (new) — `protectPrivateFile` sets a **protected
  NTFS DACL** on the log file granting only the current user, SYSTEM, and Administrators
  `GENERIC_ALL` (via `ACLFromEntries` + `SetNamedSecurityInfo`). This is the real Windows
  equivalent of POSIX `0600`; it strips inherited permissive entries. `sink_other.go` is a no-op
  for POSIX, where mode bits already enforce privacy. Failure is fail-closed (logger init fails).
- `backend/infrastructure/logging/zap_test.go` — the test now closes the sink explicitly
  (idempotency, `Sync`-after-close, and write-after-close-error are asserted) plus a `t.Cleanup`
  safety net, and asserts privacy on both the current and the rotated (`.1`) files via
  `assertPrivateFile`.
- `backend/infrastructure/logging/zap_windows_test.go` (new) / `zap_unix_test.go` (new) —
  platform-correct privacy assertions: POSIX checks `Perm()&0077 == 0`; Windows walks the file's
  DACL and requires every ACE to target only the current user, SYSTEM (`S-1-5-18`), or
  Administrators (`S-1-5-32-544`). The Windows check is stronger than the old (meaningless) mode
  check — nothing was skipped or weakened.
- `backend/infrastructure/legacydata/service_test.go` — close `targetDB` and `imported` handles
  (`defer func() { sqlDB, _ := db.DB(); _ = sqlDB.Close() }()`, matching the convention in
  `db_migration_test.go`) so TempDir cleanup succeeds on Windows.
- `backend/infrastructure/di/wire.go` + regenerated `wire_gen.go` — added `LogSink *logging.Sink`
  to `App` and `logging.NewSink` to `InfrastructureSet`. Also repaired the wire generate pipeline,
  which had drifted from the checked-in `wire_gen.go` (diagnostics commit added the
  `appdiagnostics.Recorder` boundary without the provider; added `ProvideRecorder` so
  `go generate ./backend/infrastructure/di` works again; generated output is behaviorally
  identical apart from the new sink).
- `apps/desktop/main.go` — `DesktopApp.shutdown` now closes `diApp.LogSink` after the DB is
  closed and before TempRoot removal; the deferred final `Logger.Sync()` stays safe because
  `Sync` is a no-op after close.

### Verification (Windows, go1.26.5)

- `go test ./backend/infrastructure/legacydata/ -run TestDiscoverImportAndSkipLegacyDevelopmentDatabase`
  → PASS
- `go test ./backend/infrastructure/logging/ -run TestRotatingSinkBoundsAndProtectsFiles` → PASS
- `go test ./... -count=1` → all packages ok (no failures, nothing skipped or disabled)
- `go build ./...` and `go vet` on touched packages → clean

### Notes / follow-ups

- Release/version/tag configuration untouched; no release artifact created.
- Known accepted trade-off (documented, unchanged): `legacydata.Import` closes the shared DB
  handle before the file swap; on success the app quits, and on failure the frontend surfaces the
  error (restart restores state). Repositories share the DI-provided handle, so a mid-service
  reopen cannot restore the whole graph.
- `legacydata.migrateManagedAssets` reads the real user-config legacy image directory even under
  `t.TempDir()` (test purity); harmless today but worth an injectable root if it ever matters.
- x/sys `SECURITY_DESCRIPTOR.DACL()` returns `(dacl, defaulted, err)` — absence of a DACL is
  signaled by `err` (`ERROR_OBJECT_NOT_FOUND`), not by a present flag.
