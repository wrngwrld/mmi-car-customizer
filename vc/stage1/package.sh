#!/bin/sh
# Usage: sh package.sh ARM_PROBE ABSOLUTE_ZIP_PATH
set -eu
[ "$#" -eq 2 ] || { echo "Usage: $0 ARM_PROBE ABSOLUTE_ZIP_PATH" >&2; exit 2; }
case $2 in /*.zip) ;; *) echo 'Use an absolute .zip path' >&2; exit 2 ;; esac
src=$(CDPATH= cd -- "$(dirname "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cp -R "$src/sd/mod" "$tmp/"
cp "$1" "$tmp/mod/a4vc/vc-probe"
cp "$src/ANLEITUNG.txt" "$tmp/"
(cd "$tmp" && zip -qr overlay.zip mod ANLEITUNG.txt)
unzip -t "$tmp/overlay.zip"
mv -f "$tmp/overlay.zip" "$2"
