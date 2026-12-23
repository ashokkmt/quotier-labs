# Quotier Labs

**Offline quotation management for small businesses.**

Prepare a quotation in your preferred tool, save it as a PDF and track it in Quotier Labs from the first draft through the customer’s decision. A single total is enough to record a quote, including work priced as a complete project.

[Download releases](https://github.com/ashokkmt/quotier-labs/releases) · [Run locally](docs/runbook.md) · [How it works](docs/working.md) · [Release guide](docs/release.md)

## What you can do

| Area | Workflow |
| --- | --- |
| Quotations | Attach a PDF, link a customer, record a total or GST breakdown, and set validity and follow-up dates. |
| Customer follow-up | Find a quote by number, customer or status. Review its details, replace a revision and mark it Sent, Accepted, Rejected or Cancelled. |
| Reporting | Monitor pending work on the dashboard. Compare periods, acceptance rates, customer activity and quotation value in Analytics. |
| Business records | Manage customer contacts, company branding and banking details. Import customers and export records as CSV. |
| Backup and recovery | Save records, PDFs and managed images in one archive. Restore during initial setup or from Settings. |

## Desktop availability

Windows x64 releases include an installer and a standalone executable. The universal macOS disk image supports Apple silicon and Intel. Current unsigned releases require manual installation. Beta builds use a separate data profile.

Quotations stay on your computer. Each saved PDF has a managed copy, so moving the original file will not break the quotation. **Keep a backup on another drive** to protect against device loss.

## Development

The desktop app uses Wails v3.1.0, Go and SQLite with a React, TypeScript and Vite interface. Install the [platform prerequisites](docs/runbook.md) and run these commands from the repository root.

```sh
make setup
make dev
```

| Command | Purpose |
| --- | --- |
| `make test` | Run Go and frontend tests |
| `make build` | Build an optimized desktop app with a local development profile |
| `make perf-size` | Rebuild and measure the optimized app, excluding installers and unrelated output |

For setup, troubleshooting and development resets, see the [runbook](docs/runbook.md). For versions, data locations, backup limits and update behavior, see [How Quotier Labs works](docs/working.md). Maintainers can follow the [release guide](docs/release.md) to package and publish a version.
