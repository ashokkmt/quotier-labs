# WORKLOG

This is a concise engineering record of meaningful repository changes made by coding agents. It complements Git history: commits show the exact diff; this file records intent, validation, and remaining risk.

## Entry format

Add new entries in `reverse order means new entry at the top of previous entry` i.e. immediately below `## Entries` so the latest entry is first. And also don't delete previous entries title.

```markdown
### YYYY-MM-DDTHH:MMZ — Short outcome

- **Phase/area:** Phase N / component
- **Summary:** What changed and why, in one or two sentences.
- **Files/components:** `path`, package, service, migration, or `None`.
- **Validation:** Commands/checks run and their results. For anything not run, state why and the remaining risk.
- **Follow-up:** Next action, known limitation, or `None`.
- **References:** Issue, PR, commit, ADR, or `None`.
```

## Entries

### 2026-12-26T06:31:38Z — Prepare v1.4.0 stable release

- **Outcome** Prepared stable release notes with profile and database compatibility guidance. Kept the previous beta notes, corrected worklog paths and consolidated a duplicate logo entry.
- **Files** CHANGELOG.md, AGENTS.md, WORKLOG.md
- **Validation** Checked origin/main and available tags with git ls-remote. Passed make test (Go race suite and 17 UI tests), make perf-size (18.5 MiB Windows build, Vite chunk warning), node scripts/bash.mjs scripts/check-runtime-paths.sh, git diff --exit-code -- ui/bindings, git diff --check and the release workflow's changelog heading and content checks.
- **Follow-ups** make unsigned-release-windows requires NSIS (command -v makensis found none). make unsigned-release-macos requires a Mac. Installer, checksum, PDF, backup, restore and upgrade smoke tests on packaged builds remain unverified.

### 2026-12-26T06:18:00Z — Company logo preview and replacement

- **Outcome** Setup completion displays the selected logo with an icon fallback. Company Settings supports circular preview, upload, replacement and removal with Save Changes or Cancel.
- **Files** CompanyLogo, CompanyLogo.test, CompanyProfile, StepBranding, OnboardingWizard, docs/working.md
- **Validation** In ui, npm.cmd test -- src/features/company was unavailable (npm missing from PATH). Used node_modules/.bin directly. vitest.cmd run src/features/company passed 2 tests, vitest.cmd run --maxWorkers=2 passed 17. tsc.cmd -b and vite.cmd build passed with a bundle size warning. oxlint.cmd . reported unrelated warnings. prettier.cmd --check . flagged 84 files. Focused oxlint and Prettier checks passed on all five edited TSX files. git diff --check passed. Headless Edge with mock Wails calls passed after correcting fixture imports and step labels. Checked setup completion with unrelated steps stubbed, profile preview, replacement, cancel and save payload.
- **Follow-ups** Native picker and disk persistence untested. Broad formatting issues remain.

### 2026-12-25T13:39:00Z — Sync live Figma delta for collapsed Sidebar toggle and New/Edit quotation header actions (Option A)

- **Outcome:** Implemented the two live Figma `UI-DESIGN` updates inside `D:/projects/quotier-labs-figma-ui-redesign` (`feature/figma-ui-redesign`): (1) collapsed `64px` sidebar (`60:470` + `182:2779`) now uses a single `36×36px` button inside a `70px` header that crossfades from the tinted `Q` logo tile to the bordered `PanelLeftOpen` (`20px`) icon on hover/focus, with a centered `44×40px` theme toggle; (2) moved `Cancel` and `Save quotation` / `Save changes` into `PageHeader` `actions` on both `New quotation` and `Edit quotation` (Option A) and removed the bottom sticky bar while preserving `isCancelledError` / `toast` error handling.
- **Files:** `ui/src/layouts/Sidebar.tsx`, `ui/src/workspace.css`, `ui/src/features/quotations/NewQuotation.tsx`.
- **Validation:**
  - `npx prettier --check --end-of-line auto` (all 3 files): PASS.
  - `npx oxlint src/layouts/Sidebar.tsx src/features/quotations/NewQuotation.tsx`: PASS (0 warnings, 0 errors).
  - `npx tsc --noEmit` & `npm run build`: PASS (exit 0, 2093 modules, `dist/assets/index-B64DGE4q.css` 83.41 kB, `dist/assets/index-DLdAFVeO.js` 761.77 kB; pre-existing >500 kB chunk warning).
  - `npm run test` (in `ui/`): PASS (6 files, 16 tests, exit 0).
  - `git -C D:/projects/quotier-labs status --short`: only pre-existing `M WORKLOG.md`.
  - Live browser verification (`http://127.0.0.1:5181/`): confirmed `/quotations/new` header actions in Dark & Light (`1440×1024`) with no bottom bar, collapsed sidebar `64px` / `70px` header / `36×36px` single button `Q` → `PanelLeftOpen` hover swap / `44×40px` theme button, expand back to `238px`, and compact `480×620` clean wrap with zero horizontal overflow.
- **Follow-ups:** Verify live Edit quotation + save/cancel PDF dialogs inside the desktop Wails binary before merging. Keep work isolated in `feature/figma-ui-redesign`.

### 2026-12-25T13:27:00Z — Suppress cancelled dialog errors and move action errors to auto-dismissing toasts

- **Outcome:** Added shared `isCancelledError()` and `errorMessage()` helpers in `ui/src/lib/utils.ts` (matching Wails `RuntimeError: dialog error: cancelled by user` as well as `cancelled`/`canceled` messages). Removed persistent inline `.ql-danger-card` action-error banners across the UI and routed important runtime/action failures to auto-dismissing bottom-right toasts (`ToastProvider duration={4500}`), while preserving inline field-level input validation.
- **Files:** `ui/src/lib/{utils,utils.test}.ts`, `ui/src/components/ui/toaster.tsx`, `ui/src/features/quotations/components/QuotationPDF.tsx`, `ui/src/features/quotations/{NewQuotation,QuotationForm,QuotationList}.tsx`, `ui/src/features/company/CompanyProfile.tsx`, `ui/src/features/onboarding/components/OnboardingWizard.tsx`, `ui/src/features/onboarding/steps/{StepBranding,StepSignature}.tsx`, `ui/src/features/settings/{BackupSettings,RestoreButton,UpdateSettings,DiagnosticsSettings}.tsx`, `ui/src/features/customers/CustomerImport.tsx`, `ui/src/layouts/AppLayout.tsx`.
- **Validation:**
  - `npx prettier --check --end-of-line auto` (all 17 touched files): PASS.
  - `npx oxlint` (all 17 touched files): PASS (0 errors; 1 pre-existing warning in `DiagnosticsSettings.tsx:49`).
  - `npm run test` (in `ui/`): PASS (6 test files, 16 tests, exit 0).
  - `npm run build` (`tsc -b && vite build`, in `ui/`): PASS (exit 0, 2093 modules, `dist/assets/index-BH-j6VD4.css` 83.10 kB, `dist/assets/index-Czd-emIJ.js` 761.21 kB).
- **Follow-ups:** Retained blocking startup/missing-file states (`AppLayout` bootstrap failure, `NewQuotation` failed record load with Retry, `QuotationPDF` missing/corrupt saved file slot) and inline field validation (`QuotationForm`, `QuotationList` filter decimals, `Analytics` date order, Zod field errors). Verify live dialog cancel/failure behavior inside the desktop Wails binary.

### 2026-12-24T14:59:30Z — Match Company Settings, Settings, and expanded Sidebar strictly to Figma

- **Outcome:** Fixed the `.ql-page > div` / `.ql-page h1` CSS specificity override in `workspace.css` so `Company Settings` and `Settings` render at Figma's exact centered `800px` column (`py-[40px]`, `26px/34px` bold `h1`, no eyebrows). Removed the tinted danger card wrapper from `Restore Data` so both backup/restore inner cards share neutral card surface/border (rose tint only on icon, warning text, and `Restore from File` button). Fixed Theme `SelectTrigger` icon stacking caused by Radix `line-clamp-1`, added `flex-shrink: 0` on `.ql-side`, removed the `Q` tile from the expanded sidebar header, and ensured `"Quotier Labs"` and `"Switch to dark mode"` render untruncated at `238px`.
- **Files:** `ui/src/workspace.css`, `ui/src/layouts/Sidebar.tsx`, `ui/src/components/ThemeToggle.tsx`, `ui/src/features/company/CompanyProfile.tsx`, `ui/src/features/settings/{SettingsPage,BackupSettings,UpdateSettings,DiagnosticsSettings}.tsx`.
- **Validation:**
  - `npm run test` (in `ui/`): PASS (5 files, 13 tests, exit 0).
  - `npm run build` (`tsc -b && vite build`, in `ui/`): PASS (exit 0, `dist/assets/index-BH-j6VD4.css` 83.10 kB, `dist/assets/index-BRbPA7zw.js` 761.38 kB).
  - `npx oxlint` & `npx prettier --check --end-of-line auto` on modified files: PASS (0 errors; 1 pre-existing warning in `DiagnosticsSettings.tsx:48`).
  - Live browser verification (`http://127.0.0.1:9245/` at `1440×1024`): confirmed `.ql-settings` = `800px` centered (`y=40px`), `.ql-company-page` = `800px` centered (`y=40px`), `h1` = `26px/34px` with no eyebrows, `Dashboard` unchanged at `32px/44px` and `max-w-[1280px]`, inline Sun/Moon icon inside Theme `152×36px` trigger, neutral `Restore Data` card surface, and untruncated `238px` expanded sidebar.
- **Follow-ups:** Remind user to refresh `graphify` only if structural imports changed; keep work isolated on `feature/figma-ui-redesign`.

### 2026-12-24T14:38:30Z — Complete Figma UI-DESIGN redesign across Quotier Labs UI

- **Outcome:** Implemented the full phased redesign from the Figma `UI-DESIGN` file (`ZCAtDPVQTlyXVzAutPPYBX`, Page `0:1`) inside the isolated Git worktree `D:/projects/quotier-labs-figma-ui-redesign` (`feature/figma-ui-redesign`), preserving all Wails bindings, business logic, database schema, accessibility, and `SetDensity` wiring. Fixed Tailwind 3 `[var(--...)]/opacity` rules using `color-mix()`, aligned the sticky bottom action bar on `/quotations/new` with solid opaque `bg-[var(--sidebar)]`, and updated upload copy in Onboarding to match `image_handler.go` (`PNG, JPG, or WebP`).
- **Files:** 44 UI files in `ui/` (43 modified, 1 new `ui/src/components/PageHeader.tsx`; `0` `.go` files modified): `ui/index.html`, `ui/src/index.css`, `ui/src/workspace.css`, `ui/src/layouts/{Sidebar,AppLayout}.tsx`, `ui/src/components/{ThemeToggle,PageHeader,EmptyState,ErrorState}.tsx`, `ui/src/components/ui/{button,badge,card,dialog,input,select,textarea,table}.tsx`, `ui/src/features/dashboard/Dashboard.tsx`, `ui/src/features/analytics/{Analytics,ReportPanels}.tsx`, `ui/src/features/quotations/{QuotationList,NewQuotation,QuotationForm}.tsx`, `ui/src/features/quotations/components/{StatusBadge,QuotationPDF}.tsx`, `ui/src/features/customers/{CustomerList,CustomerForm}.tsx`, `ui/src/shared/components/{CustomerCreateDialog,DeleteConfirmDialog}.tsx`, `ui/src/features/Products.tsx`, `ui/src/features/company/CompanyProfile.tsx`, `ui/src/features/settings/{SettingsPage,BackupSettings,UpdateSettings,DiagnosticsSettings,RestoreButton}.tsx`, `ui/src/features/onboarding/components/OnboardingWizard.tsx`, `ui/src/features/onboarding/steps/Step{Welcome,CompanyInfo,Branding,GST,Bank,Signature,Backup}.tsx`.
- **Validation:**
  - `npm run test` (in `ui/`): PASS (5 files, 13 tests, exit 0).
  - `npm run build` (`tsc -b && vite build`, in `ui/`): PASS (exit 0, 2093 modules, `dist/assets/index-Dtf3Srii.css` 81.42 kB, `dist/assets/index-DbnSQYF_.js` 758.74 kB; pre-existing >500 kB chunk warning).
  - `npx oxlint .` (in `ui/`): PASS (exit 0, 0 errors; 3 pre-existing warnings in `button.tsx:49`, `use-theme.tsx:85`, `DiagnosticsSettings.tsx:48`).
  - `npx prettier --check --end-of-line auto` on modified files: PASS. Repo-wide `prettier --check .` fails due to Windows CRLF line endings.
  - `go vet ./...`: PASS (exit 0).
  - `go test ./... -count=1`: PASS (exit 0, all tested packages `ok`).
  - `gofmt -l .`: exit 0; lists Go files due to Windows CRLF checkout (ignoring CRLF, only pre-existing diff in untouched `tests/id_test.go`).
  - `staticcheck ./...`: exit 1 — 10 pre-existing findings in untouched Go files (`internal/application/update/service.go`, `internal/infrastructure/lifecycle/instance.go`, `internal/infrastructure/logging/sink_windows.go`, `zap_windows_test.go`, `internal/infrastructure/quotationpdf/store.go`).
  - Browser visual check (`http://127.0.0.1:5179/`): verified Onboarding Steps 1–7 (Dark/Light, Restore modal, 4-field Bank Details, 480×620 compact) and workspace routes (Dashboard, Quotations + Filter modal, New Quotation, Analytics, Customers, Products, Company, Settings) with zero horizontal overflow and no real UI/JS runtime bugs; noted expected Wails-absent `404 /wails/runtime` calls in standalone browser.
- **Follow-ups:**
  - Live Wails desktop WebView screenshot pass with real SQLite/PDF data was not run here (no desktop binary runtime invoked).
  - Run `graphify . --code-only` and `graphify cluster-only .` inside the worktree if updating the code graph after structural changes.
  - Keep changes isolated in `feature/figma-ui-redesign`; do not merge into `main` or remove the worktree without explicit approval.
