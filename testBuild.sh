#!/usr/bin/env bash
set -euo pipefail

OUTPUT_DIR="node_modules/.alaasmart-smoke-build"
trap 'rm -rf "$OUTPUT_DIR"' EXIT

npx vite build --minify false --logLevel error --outDir "$OUTPUT_DIR"
