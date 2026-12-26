#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-or-later
# Builds the Linux download for a release: dist/RainbowHeroes-Linux.tar.gz
# and dist/RainbowHeroes-Linux-Installer.sh.
#   bash scripts/make-linux-download.sh [TAG]     (default: the newest tag)
# The download holds the app's code from TAG, with the Linux installer
# scripts from the current branch. The starter "rainbow-hero" at the top runs it.
set -euo pipefail
cd "$(dirname "$0")/.."
TAG=${1:-$(git describe --tags --abbrev=0)}
OUT=dist; mkdir -p "$OUT"
W=$(mktemp -d); trap 'rm -rf "$W"' EXIT
git archive --prefix=RainbowHeroes/ "$TAG" | tar x -C "$W"
mkdir -p "$W/RainbowHeroes/scripts"
cp scripts/build-linux.sh scripts/linux-installer.sh scripts/make-linux-download.sh "$W/RainbowHeroes/scripts/"
cp rainbow-hero "$W/RainbowHeroes/rainbow-hero"
# Only the starter and the .sh scripts may be marked as programs.
find "$W/RainbowHeroes" -type f ! -name '*.sh' -exec chmod a-x {} +
chmod +x "$W/RainbowHeroes/rainbow-hero" "$W/RainbowHeroes"/scripts/*.sh
tar czf "$OUT/RainbowHeroes-Linux.tar.gz" --owner=0 --group=0 --sort=name -C "$W" RainbowHeroes
cp scripts/linux-installer.sh "$OUT/RainbowHeroes-Linux-Installer.sh"
echo "Made $OUT/RainbowHeroes-Linux.tar.gz and $OUT/RainbowHeroes-Linux-Installer.sh from $TAG."
