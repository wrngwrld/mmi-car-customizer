#!/bin/sh
# One-shot MU1329 experiment. The supervisor owns context restoration.
set -eu
PATH=/proc/boot:/bin:/usr/bin:/usr/sbin:/sbin:/mnt/app/armle/bin:/mnt/app/armle/usr/bin:/mnt/app/armle/sbin:/mnt/app/armle/usr/sbin:$PATH
export PATH
D=$1
CARD=$2
log="$CARD/vc-probe-$$.txt"
exec > "$log" 2>&1
fail() { echo "STOP: $*"; exit 1; }
MODE=$3
DMDT=${A4_DMDT:-/eso/bin/apps/dmdt}
[ -f "$DMDT" ] || DMDT=/mnt/app/eso/bin/apps/dmdt
FIRMWARE=${A4_VC_FIRMWARE:-/eso/lib/libdisplayinit.so}
export LD_LIBRARY_PATH=/proc/boot:/eso/lib:/mnt/app/eso/lib:${LD_LIBRARY_PATH:-}
export IPL_CONFIG_DIR=/etc/eso/production
# QNX /tmp is /dev/shmem. Use it for the renderer file only.
RUN=${A4_VC_TMP:-/ramdisk/a4-vc-probe}
RENDERER=${A4_VC_RENDERER:-/tmp/a4-vc-renderer}
own_run=0
own_renderer=0
ctx=
planes=
restore=0
phase_b=0
probe=

# Return the context and planes of the single 1440 x 542 LVDS2 display.
layout() {
    awk '
        /^[[:space:]]*display:/ { active=0 }
        /^[[:space:]]*terminal:[[:space:]]*LVDS2[[:space:]]*$/ { active=1; seen++ }
        active && /^[[:space:]]*size:[[:space:]]*1440[[:space:]]*x[[:space:]]*542[[:space:]]*$/ { size=1 }
        active && /^[[:space:]]*context id:/ { ctx=$3 }
        active && /^[[:space:]]*[0-9]+[[:space:]]*\(/ { planes=planes " " $1 }
        END { if (seen==1 && size==1 && ctx ~ /^[0-9]+$/) print ctx planes }
    ' "$1"
}

finish() {
    rc=$?
    trap - EXIT
    trap '' HUP INT TERM
    set +e
    if [ "$restore" = 1 ]; then
        echo "Restoring context $ctx to $planes"
        # This list contains only the exact numeric values validated below.
        if "$DMDT" dc "$ctx" $planes; then
            if [ "$phase_b" = 1 ]; then
                if "$DMDT" gs > "$RUN/gs" 2>&1; then
                    case "$(layout "$RUN/gs")" in
                        "$ctx"|"$ctx "*) "$DMDT" sc 4 "$ctx" || rc=1 ;;
                        *) echo "LVDS2 changed contexts or could not be identified. No switch." ;;
                    esac
                else
                    echo "Cannot read current context. No switch."
                    rc=1
                fi
            fi
        else
            echo "FAILED: restoration command failed. Restart MMI in the usual way."
            rc=1
        fi
        if "$DMDT" gs > "$RUN/gs" 2>&1; then
            cat "$RUN/gs"
            case "$(layout "$RUN/gs")" in
                "$ctx $planes") echo "Original map verified" ;;
                "$ctx"|"$ctx "*) echo "Original map not verified. Restart MMI."; rc=1 ;;
                *) echo "Original list restored if dc succeeded. LVDS2 is on a different or unknown context." ;;
            esac
        else
            cat "$RUN/gs"
            rc=1
        fi
    fi
    if [ -n "$probe" ]; then
        # Capture wait even if the child died before the first frame.
        kill -TERM "$probe" 2>/dev/null
        wait "$probe" 2>/dev/null
        echo "Renderer exit code: $?"
    fi
    if [ "$own_renderer" = 1 ]; then
        rm -f "$RENDERER" || { echo "FAILED: cannot remove renderer $RENDERER"; rc=1; }
    fi
    if [ "$own_run" = 1 ]; then
        [ ! -f "$RUN/frames" ] || cat "$RUN/frames"
        rm -rf "$RUN" || { echo "FAILED: cannot remove working directory $RUN"; rc=1; }
    fi
    echo "Log: $log"
    exit "$rc"
}
trap finish EXIT
trap 'fail "interrupted by signal"' HUP INT TERM
mkdir "$RUN" || fail "cannot create working directory $RUN (already exists or unavailable)"
own_run=1

if command -v cksum >/dev/null 2>&1; then
    sum=$(cksum < "$FIRMWARE") || fail "cannot identify libdisplayinit"
    case $sum in '3124452657 11112') ;; *) fail "unexpected MU1329 library fingerprint: $sum" ;; esac
else
    [ -f "$FIRMWARE" ] || fail "libdisplayinit not found: $FIRMWARE"
    listing=$(LC_ALL=C ls -ln "$FIRMWARE") || fail "cannot read libdisplayinit size"
    size=$(echo "$listing" | awk 'NR == 1 {print $5}')
    [ "$size" = 11112 ] || fail "cksum fehlt, falsche libdisplayinit-Groesse: $size Bytes (erwartet 11112)"
    echo "cksum fehlt, nur Größe geprüft: $size Bytes"
fi
for query in gs gd gc; do
    "$DMDT" "$query" > "$RUN/$query" 2>&1 || { cat "$RUN/$query"; fail "dmdt $query failed"; }
    printf '\n--- dmdt %s ---\n' "$query"
    cat "$RUN/$query"
done
[ -s "$RUN/gd" ] && [ -s "$RUN/gc" ] || fail "missing displayable or context list"
for query in gs gd gc; do
    if grep -Eq '(^|[^0-9])96([^0-9]|$)' "$RUN/$query"; then
        fail "window 96 appears in the current configuration"
    fi
done

original=$(layout "$RUN/gs")
case $original in
    '72 33') ctx=72; planes='33' ;;
    '74 20 102 101 33') ctx=74; planes='20 102 101 33' ;;
    *) fail "Audi-Karte im VC waehlen, CarPlay trennen, Maps on Cluster ausschalten: $original" ;;
esac
# Reserve exclusively so failure during cp cannot overwrite another run's file.
[ ! -e "$RENDERER" ] && [ ! -L "$RENDERER" ] ||
    fail "renderer destination already exists: $RENDERER"
(set -C; : > "$RENDERER") || fail "cannot reserve renderer file $RENDERER"
own_renderer=1
cp "$D/vc-probe" "$RENDERER" || fail "cannot copy renderer to $RENDERER"
chmod 700 "$RENDERER" || fail "cannot make renderer executable: $RENDERER"
export GRAPHICS_ROOT=/proc/boot
echo "PATH=$PATH"
echo "GRAPHICS_ROOT=$GRAPHICS_ROOT"
echo "LD_LIBRARY_PATH=$LD_LIBRARY_PATH"
"$RENDERER" 96 "$MODE" "$RUN/phase" > "$RUN/frames" 2>&1 &
probe=$!
for step in 1 2 3 4; do
    grep -q '^VC probe posted first frame$' "$RUN/frames" && break
    kill -0 "$probe" 2>/dev/null || break
    sleep 1
done
grep -q '^VC probe posted first frame$' "$RUN/frames" || fail "renderer did not post a frame"
kill -0 "$probe" 2>/dev/null || fail "renderer already stopped"
"$DMDT" gs > "$RUN/gs" 2>&1 || fail "cannot recheck LVDS2"
[ "$(layout "$RUN/gs")" = "$original" ] || fail "LVDS2 changed before Phase A"

run_phase() {
    phase=$1
    printf '%s\n' "$phase" > "$RUN/phase.new" || fail "cannot write Phase $phase marker"
    mv -f "$RUN/phase.new" "$RUN/phase" || fail "cannot set Phase $phase marker"
    echo "Phase $phase"
    "$DMDT" gs || echo "Phase $phase: gs failed"
    {
        # Wait for the labelled frame, so the two photos can be compared.
        for step in 1 2 3; do
            grep -q "^VC phase $phase posted$" "$RUN/frames" && break
            kill -0 "$probe" 2>/dev/null || fail "renderer stopped during Phase $phase"
            sleep 1
        done
        grep -q "^VC phase $phase posted$" "$RUN/frames" || fail "label not posted for Phase $phase"
    }
    "$DMDT" ts 4 "$CARD/vc-probe-$$-$phase.png" || echo "Phase $phase: screenshot failed"
    # Test fixtures can shorten the hold without changing the shipped defaults.
    for step in $(awk 'BEGIN { for (i=0;i<ARGV[1];i++) print i; exit }' "${A4_VC_PHASE_SECONDS:-15}"); do
        kill -0 "$probe" 2>/dev/null || fail "renderer stopped during Phase $phase"
        sleep 1
    done
    kill -0 "$probe" 2>/dev/null || fail "renderer stopped during Phase $phase"
}

# Arm cleanup before dc in case it reports failure after mutating the list.
restore=1
case $ctx in
    72) "$DMDT" dc 72 96 33 || fail "context declaration failed" ;;
    74) "$DMDT" dc 74 20 102 101 96 33 || fail "context declaration failed" ;;
esac
run_phase A
"$DMDT" gs > "$RUN/gs" 2>&1 || fail "cannot recheck LVDS2"
case "$(layout "$RUN/gs")" in
    "$ctx"|"$ctx "*) ;;
    *) fail "LVDS2 changed before Phase B" ;;
esac
phase_b=1
"$DMDT" sc 4 "$ctx" || fail "phase B context switch failed"
run_phase B
echo "Probe complete"
