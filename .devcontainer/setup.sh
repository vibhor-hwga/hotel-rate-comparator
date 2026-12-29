#!/usr/bin/env bash
# Runs once when the Codespace is created.
set -euo pipefail

VERSION=1.11.0
SHA256=aa4f18975ef08c367052549568e06f94038a6c3755c4581fa1556f5eb62fa24f
FILE="temporal_cli_${VERSION}_linux_amd64.tar.gz"

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
curl -fsSL "https://github.com/temporalio/cli/releases/download/v${VERSION}/${FILE}" -o "$tmp/$FILE"
echo "${SHA256}  $tmp/$FILE" | sha256sum --check
tar -xzf "$tmp/$FILE" -C "$tmp" temporal
sudo install -m 0755 "$tmp/temporal" /usr/local/bin/temporal
temporal --version

(cd backend && npm ci && npm run build)
(cd frontend && npm ci)
