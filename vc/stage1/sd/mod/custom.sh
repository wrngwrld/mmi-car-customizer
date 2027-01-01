#!/bin/sh
# Launch the VC test or read-only diagnostic through M.I.B.'s Green Engineering Menu.
set -eu
PATH=/proc/boot:/bin:/usr/bin:/usr/sbin:/sbin:/mnt/app/armle/bin:/mnt/app/armle/usr/bin:/mnt/app/armle/sbin:/mnt/app/armle/usr/sbin:$PATH
export PATH
unset LD_PRELOAD
case $0 in */*) D=${0%/*} ;; *) D=. ;; esac
D=$(cd "$D" && pwd)
if [ -z "${A4_DMDT:-}" ] && [ ! -d /mnt/app/eso/hmi/lsd ] && [ -d /net/mmx/mnt/app/eso/hmi/lsd ]; then
    exec on -f mmx /bin/sh "$D/custom.sh"
fi
for CARD in "${D%/mod}" /fs/sda0 /fs/sdb0 /net/mmx/fs/sda0 /net/mmx/fs/sdb0; do
    [ -f "$CARD/mod/a4vc/capture.sh" ] || continue
    if [ ! -w "$CARD" ]; then mount -uw "$CARD" 2>/dev/null || continue; fi
    mode=audi
    if [ -f "$D/a4vc/MODE" ]; then
        mode=$(tr -d '\r' < "$D/a4vc/MODE")
    fi
    case $mode in audi|pattern|performance|overlay) ;; *) echo "Invalid VC MODE: $mode"; exit 2 ;; esac
    if [ "$mode" != audi ]; then
        [ -f "$D/a4vc/vc-probe" ] || { echo "VC probe executable missing"; exit 1; }
        echo "VC probe started. See vc-probe-*.txt on the SD card."
        exec /bin/sh "$D/a4vc/run-probe.sh" "$D/a4vc" "$CARD" "$mode"
    fi
    exec /bin/sh "$D/a4vc/capture.sh" "$CARD"
done
echo 'FAILED: no writable VC diagnostic SD card found' >&2
exit 1
