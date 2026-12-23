.PHONY: setup prepare build dev generate dev-reset dev-open-data test lint check-runtime-paths \
        release unsigned-release-macos unsigned-release-windows perf-bench perf-size

build dev generate: prepare
	@node scripts/bash.mjs scripts/dev.sh $@

setup:
	go mod download
	npm --prefix ui ci
	npm --prefix ui run build

# Go embeds ui/dist even when Vite serves the live UI.
prepare:
ifeq ($(wildcard ui/node_modules/.bin/vite),)
	npm --prefix ui ci
endif
ifeq ($(wildcard ui/dist/index.html),)
	npm --prefix ui run build
endif

dev-reset:
	@node scripts/bash.mjs scripts/dev-reset.sh

dev-open-data:
ifeq ($(OS),Windows_NT)
	explorer.exe .devdata\quotier-labs
else
	open .devdata/quotier-labs || xdg-open .devdata/quotier-labs
endif

test: prepare
	go test -race ./...
	npm --prefix ui test

lint: prepare check-runtime-paths
	go run github.com/golangci/golangci-lint/cmd/golangci-lint@latest run ./...
	npm --prefix ui run lint

check-runtime-paths:
	@node scripts/bash.mjs scripts/check-runtime-paths.sh

release:
	@node scripts/bash.mjs scripts/build-release.sh

unsigned-release-macos unsigned-release-windows:
	@node scripts/bash.mjs scripts/package-$(subst -release,,$@).sh

perf-bench:
	go test -bench=. -benchmem ./internal/infrastructure/quotationpdf

perf-size:
	node scripts/perf/report-size.mjs apps/desktop/build/bin
