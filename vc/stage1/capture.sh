#!/bin/sh
# Run from the MMI shell with a writable SD directory as the sole argument.
set -eu
PATH=/proc/boot:/bin:/usr/bin:/usr/sbin:/sbin:/mnt/app/armle/bin:/mnt/app/armle/usr/bin:/mnt/app/armle/sbin:/mnt/app/armle/usr/sbin:$PATH
export PATH
[ "$#" -eq 1 ] && [ -d "$1" ] && [ -w "$1" ] || {
    echo 'Usage: sh capture.sh /path/to/sd-directory' >&2
    exit 2
}
export LD_LIBRARY_PATH=/eso/lib:/mnt/app/eso/lib:${LD_LIBRARY_PATH:-}
DMDT=${A4_DMDT:-/eso/bin/apps/dmdt}
[ -f "$DMDT" ] || DMDT=/mnt/app/eso/bin/apps/dmdt
export IPL_CONFIG_DIR=/etc/eso/production
log="$1/vc-displaymanager-$$.txt"
status=0
(
    set -C
    for query in gs gd gc; do
        printf '\n--- dmdt %s ---\n' "$query"
        "$DMDT" "$query" || status=1
    done
    exit "$status"
) > "$log" 2>&1 || {
    echo "Capture incomplete. Check $log" >&2
    exit 1
}
echo "Saved $log"
