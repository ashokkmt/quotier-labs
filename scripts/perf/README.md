# Performance workflows

These checks are local, report-only evidence; they do not collect telemetry or define release gates.

Run `make perf-size` to rebuild the optimized desktop app and write `artifact-sizes.json`. Only the current platform executable or macOS bundle counts. Close any running dev app first.

Run `make perf-bench` for the PDF allocation reports. Run `node scripts/perf/report-size.mjs <artifact-directory>` after a packaged build to write `artifact-sizes.json`.

Use synthetic PDFs to measure opening, replacement, download and backup. Record a warm idle baseline and compare memory use after repeating the workflow 20 times.
