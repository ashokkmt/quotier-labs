# Releasing Quotier Labs

[Desktop release](../.github/workflows/release.yml) builds Windows x64 and universal macOS packages from the same tagged commit. Linux runs verification only. The [runbook](runbook.md) covers prerequisites and [How Quotier Labs works](working.md) explains versions, profiles and update checks.

## Choose a release mode

In GitHub, open **Settings → Secrets and variables → Actions → Variables**. The repository variable `SIGNED_RELEASES_ENABLED` controls which event can start a release.

| Value | Push a version tag | Run workflow on the default branch with an existing tag |
| --- | --- | --- |
| Unset or `false` (current default) | Publish unsigned downloads automatically | Signed jobs skipped |
| `true` | Automatic publishing skipped | Build a signed draft for review |

Leave it unset while distributing unsigned builds. The variable does not supply certificates. A signing failure stops the run. To pause all releases, disable **Desktop release** in the Actions tab. Restrict creation and modification of `v*` tags to maintainers. The publish job needs permission to write repository contents.

## Write the release notes before tagging

Add the new release at the top of [CHANGELOG.md](../CHANGELOG.md). Use the exact Git tag as a level-two heading, including the leading `v`. Put the description below it and use level-three headings for sections such as `### What's new` and `### Breaking changes`. Include any upgrade instructions, platform requirements and signing or beta warnings that users need.

Keep the two most recent entries. Remove the oldest when adding a third. Commit the changelog with the release changes **before creating the tag**.

The workflow reads the tagged commit. It uses the text after the matching heading up to the next level-two heading or end of file. This becomes the full GitHub release description for unsigned releases and signed drafts. Signed update manifests use the same notes, limited to 12,000 characters. A missing, duplicate or empty entry stops publication. Editing the changelog on the default branch later does not update an existing release.

## Publish an unsigned release

1. Commit the changelog, workflow and release scripts to the default branch. Check `git status --short`, run `make test` and `make perf-size`, then test the app. Review the migration warning below before tagging.
2. Pick an unused version and push **one** tag on the reviewed commit. The following example publishes a beta.

```sh
git push origin main
git tag -a v1.4.0-beta.1 -m "Quotier Labs 1.4.0 beta 1"
git push origin v1.4.0-beta.1
```

3. Follow **Actions → Desktop release**. After the checks and both native builds succeed, the workflow verifies checksums and creates a public GitHub Release with the matching changelog description. No manual upload or signing secrets are needed.
4. Check **Releases** and download the installer for each platform. For stable distribution repeat with an unused stable tag such as `v1.4.0`. Never repoint a published tag.

| Tag | GitHub release title | Visibility |
| --- | --- | --- |
| `v1.4.0-beta.1` | Quotier Labs 1.4.0-beta.1 (Unsigned) | Prerelease, excluded from Latest |
| `v1.4.0` | Quotier Labs 1.4.0 (Unsigned) | Regular release, eligible for Latest |

Use `vMAJOR.MINOR.PATCH` or `vMAJOR.MINOR.PATCH-beta.N` with N starting at 1. Annotated tags are recommended. Unsigned builds also accept lightweight tags. Pushing a branch alone does not publish. If a build fails, review its logs and rerun the same tag for a transient failure. Use a new version for code changes.

### Files published for each version

| Download | Who should use it |
| --- | --- |
| `quotier-labs-<version>-windows-amd64-unsigned-installer.exe` | Windows x64, normal per-user install with shortcuts |
| `quotier-labs-<version>-windows-amd64-unsigned.exe` | Standalone Windows x64 app, requires WebView2 and uses the installed channel's data |
| `quotier-labs-<version>-macos-universal-unsigned.dmg` | Intel and Apple silicon Macs, drag the app to Applications |

Each file has a matching `.sha256`. Unsigned builds can trigger SmartScreen or Gatekeeper warnings. Checksums help detect transfer errors and do not establish publisher identity. Users install updates manually. Only signed releases include the signed update manifest.

**Database compatibility** — The PDF app uses schema 5. Pre-PDF schema 12 profiles cannot open in this build. Do not offer this release as an in-place upgrade to those users. Test a beta first with disposable data. Stable packages share the production profile even when unsigned.

## Local builds without publishing

Run from a clean checkout with full Git history on each native host. Keep the tag local while testing. When multiple tags point to the same commit, set `QL_RELEASE_TAG` to the exact one to package. The scripts verify that it points to HEAD.

| Purpose | Command | Output |
| --- | --- | --- |
| Optimized development build, no tag needed | `make build` | `apps/desktop/build/bin/` |
| Rebuild and measure the optimized app | `make perf-size` | `artifact-sizes.json` |
| Tagged Windows app and installer | `make unsigned-release-windows` | `local-release-artifacts/windows/` |
| Tagged Mac app and DMG | `make unsigned-release-macos` | `local-release-artifacts/macos/` |

Windows packaging requires NSIS 3 with `makensis.exe` on PATH. macOS requires Xcode command line tools and `hdiutil`. Local tagged builds use the tag's actual profile. Build from the same tag on both platforms.

## Signed packages

### One-time setup

Keep signing credentials outside the repository. Platform certificates establish publisher identity. A separate Ed25519 key signs update metadata. Generate it once in a protected folder using Bash and OpenSSL, then retain a secure backup.

```sh
umask 077
openssl genpkey -algorithm Ed25519 -out update.pem
openssl pkey -in update.pem -pubout -outform DER | tail -c 32 | base64
```

Use the last output as `QUOTIER_UPDATE_PUBLIC_KEY` on both hosts. Keep the private PEM on the finalization host. Existing installations rely on the matching public key.

### Local signed build

1. **Windows** — Install NSIS, Windows SDK SignTool and your signing provider. Make `makensis` and `signtool` available on PATH. Set `QUOTIER_WINDOWS_CERT_SHA1` to the installed signing certificate thumbprint. Run `make release`.
2. **macOS** — Install Developer ID Application and Installer certificates. Set `APPLE_DEVELOPER_ID_APPLICATION` and `APPLE_DEVELOPER_ID_INSTALLER` to their full identity names. Run `xcrun notarytool store-credentials quotier-local`, set `APPLE_NOTARY_PROFILE=quotier-local` in the environment and run `make release`.
3. Combine both hosts' outputs in `release-artifacts/` on the same tagged checkout. Export the variables below in Bash. Set the minimum source version to the oldest tested compatible PDF release, without a leading `v`. Use the current version for a first release with no supported predecessor.

```sh
export QUOTIER_UPDATE_PRIVATE_KEY_FILE=/secure/path/update.pem
export QUOTIER_MINIMUM_SOURCE_VERSION=1.4.0-beta.1
export QUOTIER_MINIMUM_DB_SCHEMA=5
bash scripts/finalize-release.sh
```

Upload packages, checksums, `quotierlabs-update.json` and its signature together to a draft on the matching GitHub tag.

### Enable manual signed releases on GitHub

Configure these repository secrets for [release.yml](../.github/workflows/release.yml). Encode P12 files and the private PEM as single-line base64 for the B64 fields.

| Purpose | Secrets |
| --- | --- |
| Apple certificates | `MAC_CERT_P12_B64`, `MAC_CERT_PASSWORD`, `MAC_INSTALLER_CERT_P12_B64`, `MAC_INSTALLER_CERT_PASSWORD`, `APPLE_DEVELOPER_ID_APPLICATION`, `APPLE_DEVELOPER_ID_INSTALLER` |
| Notarization | `APPLE_ID`, `APPLE_TEAM_ID`, `APPLE_APP_PASSWORD` |
| DigiCert KeyLocker | `SM_HOST`, `SM_API_KEY`, `SM_CLIENT_CERT_FILE_B64`, `SM_CLIENT_CERT_PASSWORD`, `SM_CODE_SIGNING_CERT_SHA1_HASH` |
| Update metadata | `QUOTIER_UPDATE_PUBLIC_KEY`, `UPDATE_PRIVATE_KEY_PEM_B64` |

1. Set repository variables `QUOTIER_MINIMUM_SOURCE_VERSION` and `QUOTIER_MINIMUM_DB_SCHEMA` as above. Configure the secrets and allow artifact attestations. Set `SIGNED_RELEASES_ENABLED` to `true` **before pushing the new tag**.
2. Commit the matching changelog entry, then create and push an unused annotated tag on the reviewed commit. The automatic unsigned run is now skipped.
3. Open **Actions → Desktop release → Run workflow**. Select the default branch, enter the full tag (including `v`) and run. Alternatively use `gh workflow run release.yml --ref main -f tag=v1.4.0` for that example tag on a repository with default branch `main`.
4. The workflow checks out the specified tag, verifies it is annotated and builds both platforms. It signs the Windows binaries, signs and notarizes the Mac DMG and PKG, signs the update manifest and adds an SBOM and provenance. Inspect the resulting draft and publish after verification. Beta drafts retain the prerelease flag.
5. To return to unsigned releases, remove the variable or set it to `false` before pushing a **new** tag. Existing releases are unchanged. Signed clients require signed manifests, so plan a manual handoff if changing back.

See GitHub's [manual workflow guide](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow) and [release creation options](https://cli.github.com/manual/gh_release_create).

## Before publishing

Check version, channel and filenames. Verify checksums from the artifact directory with `sha256sum -c *.sha256` in Git Bash or `shasum -a 256 -c *.sha256` on macOS. For signed builds verify the Windows signature with `signtool verify /pa /all /v <installer.exe>` and Mac packages with `xcrun stapler validate <file>`. Test install, PDF creation, backup, restore and a supported upgrade on disposable profiles. For unsigned automation, complete local package testing before pushing the tag. For signed releases, complete these checks before publishing the draft.
