#!/bin/sh
# Usage: QNX_HEADERS=/path/to/qnx6/usr/include sh build.sh /path/to/output
set -eu
[ "$#" -eq 1 ] || { echo "Usage: $0 OUTPUT" >&2; exit 2; }
: "${QNX_HEADERS:?Set QNX_HEADERS to the SDK usr/include directory}"
src=$(CDPATH= cd -- "$(dirname "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
"${VC_PYTHON:-python3}" "$src/../art.py" "$tmp"
clang --target=armv7-unknown-linux-gnueabi -D__QNXNTO__ -D__ARM__ \
    -D__LITTLEENDIAN__ -isystem "$QNX_HEADERS" -std=c99 -Wall -Wextra \
    -I"$tmp" -c "$src/probe.c" -o "$tmp/probe.o"
docker run --rm --platform linux/amd64 --network none -v "$tmp:/w" qnx-sdp-local sh -ec '
    sdk=/opt/qnx650/target/qnx6/armle-v7
    ntoarmv7-ld -EL -dynamic-linker /usr/lib/ldqnx.so.2 --allow-shlib-undefined \
        -o /w/vc-probe "$sdk/lib/crt1.o" /w/probe.o \
        -L"$sdk/lib" -L"$sdk/usr/lib" -lEGL -lGLESv2 -lc
'
cp "$tmp/vc-probe" "$1"
