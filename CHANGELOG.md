# Changelog

## v1.4.0

### Before you upgrade

**If you use the built-in quotation editor, keep your current app and make a separate backup.** This release removes the editor, template designer and document generator. It cannot open the previous editor’s database (schema 12). There is no in-place upgrade to the PDF database (schema 5).

Stable builds use your production profile. Records from the beta profile do not transfer automatically.

### What's new

- Prepare a quotation in your preferred tool, then attach the finished PDF to a customer. Quotier Labs keeps a local copy so you can move the original or replace it with a revision.
- Record a total or a net amount with GST. Track quotation status, validity and follow-up dates, then compare values and acceptance rates in Dashboard and Analytics.
- Back up business records, PDFs and company images together. Restore a compatible backup during setup or from Settings.

### Improvements since the beta

- The redesigned workspace includes a collapsible sidebar and updated actions for creating and editing quotations.
- The setup completion screen now shows your uploaded company logo. In Company Settings, preview it in a circle, replace it or remove it, then choose **Save Changes**.

### Installation

Windows x64 and universal macOS downloads are available. The standalone Windows app requires WebView2. Unsigned builds may trigger SmartScreen or Gatekeeper warnings. Check the SHA-256 checksum for your download and install unsigned updates manually.

## v1.4.0-beta.1

Quotier Labs now manages quotations you prepare in your preferred tools. Attach the finished PDF, record the price and follow the quotation through to the customer’s decision.

### What's new

- **PDF quotations** — Attach a PDF to a customer and manage each quotation on its own page. Replace the PDF when you revise the proposal.
- **Flexible pricing** — Record a single total or enter a net amount and GST breakdown.
- **Quotation tracking** — Track Draft, Sent, Accepted, Rejected and Cancelled statuses. Set validity and follow-up dates.
- **Dashboard and Analytics** — Review pending decisions, compare periods and explore acceptance rates, quotation values and customer activity.
- **Managed storage** — Quotier Labs saves a local copy of each PDF and checks its integrity when reading it. Moving the original file won’t break the quotation.
- **Backup and recovery** — Back up business records, PDFs and managed images together. Restore a backup during initial setup or from Settings.

### Improvements

- Upgraded the desktop app to Wails v3.1.0.
- Reduced the optimized Windows executable from 24.5 MiB to 18.5 MiB, about 24.5% smaller.

### Breaking changes

The built-in quotation editor, template designer and legacy document generator have been removed.

**Use a fresh beta profile for testing.** The new database uses schema 5 and cannot open the previous editor’s schema 12. If you have existing business data, keep your current app and a separate backup. Reinstalling the beta may reuse an existing beta profile.

### Downloads

| Platform | Download |
| --- | --- |
| Windows x64 | Installer (.exe), recommended for most users |
| Windows x64 | Standalone executable (.exe), requires WebView2 |
| macOS, Apple silicon and Intel | Universal disk image (.dmg) |

### Beta notice

This unsigned beta is intended for testing and feedback. Windows SmartScreen or macOS Gatekeeper may display a warning. Check the SHA-256 checksum for your download and install updates manually. Keep regular backups of your business data.

[Report a bug or suggest an improvement](https://github.com/ashokkmt/quotier-labs/issues).
