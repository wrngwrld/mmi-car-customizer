#!/bin/sh
# A4 MU1329. Run as mod/custom.sh from GEM, on a separate M.I.B. card.
# Print only. Never remount, create a test file or start the installer.
PATH=/proc/boot:/bin:/usr/bin:/usr/sbin:/sbin:/mnt/app/armle/bin:/mnt/app/armle/usr/bin
export PATH
if [ "${1:-}" != --mmx ] && [ ! -d /mnt/app/eso/hmi/lsd ] && [ -d /net/mmx/mnt/app/eso/hmi/lsd ]; then
    exec on -f mmx /bin/sh "$0" --mmx
fi
if [ ! -d /mnt/app/eso/hmi/lsd ]; then
    echo "MMX application folder unavailable"
    exit 1
fi
echo "A4 read-only check. GEM process:"
id
echo "Menu JVM: PID, name, effective UID and GID"
pidin -p j9 -F "%a %N %W %X" || echo "JVM credentials unavailable"
echo "Directory permissions (current mounts)"
ls -ldn /mnt/app/eso/hmi/lsd/kzbs/HMISystemEvoHigh /mnt/app/eso/hmi/lsd/jars /mnt/persist/var
echo "Space in KiB"
df -k /mnt/app /mnt/persist
for card in /fs/sda0 /fs/sdb0 /net/mmx/fs/sda0 /net/mmx/fs/sdb0; do
    if [ -f "$card/mod/custom.sh" ]; then
        ls -ldn "$card" "$card/mod"
        df -k "$card"
    fi
done
echo "End. No write or remount attempted."
