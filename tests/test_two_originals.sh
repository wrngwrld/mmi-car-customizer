#!/bin/sh
# Host test for a file of which Audi has two versions (the A3 sedan's parking aid: MU1326 and MU1168). Made-up files take the place of
# Audi's, so it needs none of them.   usage: tests/test_two_originals.sh [/bin/ksh]
set -u
ROOT=$(cd "$(dirname "$0")/.." && pwd)
SH=${1:-/bin/sh}
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
P=$(command -v python3); sum() { "$P" "$ROOT/sd_package/mod/a4carmenu/sha256.py" "$1"; }
pass=0; failn=0
check() { if [ "$2" = "$3" ]; then pass=$((pass+1)); else failn=$((failn+1)); echo "FAIL: $1 (got '$2', want '$3')"; fi; }
OLDFW=06381929fb432dafaa84aa52172a80df64210c1dad58f708180c7eed59b7dad4        # MU1326
NEWFW=e908e4aba78740aa49849ec356f14163a25acc4900c753aa7d71974c8e5077b5        # MU1168
NAMES="MEKKA_COMPASS_AU371 OPS_AU371 CARMENU_AU371 MAINWIZARD_AU371"; O=OPS_AU371
mkdir "$T/files" "$T/unit"
for n in $NAMES; do echo "audi $n" > "$T/files/$n"; done; echo "audi P4203 $O" > "$T/files/$O.p4203"
cp "$ROOT/sd_package/mod/custom.sh" "$T/custom.sh"
swap() { sed "s/$1/$2/g" "$T/custom.sh" > "$T/new" && mv "$T/new" "$T/custom.sh"; }
check "the installer knows both" "$(grep -c -e "OPS_AU371) OSHA=$OLDFW\$" -e "OPS_AU371) ALSO=$NEWFW ;;\$" "$T/custom.sh")" 2
swap "$OLDFW" "$(sum "$T/files/$O")"; swap "$NEWFW" "$(sum "$T/files/$O.p4203")"
for n in MEKKA_COMPASS_AU371 CARMENU_AU371 MAINWIZARD_AU371; do swap "$(sed -n "s/^ *$n) OSHA=//p" "$T/custom.sh")" "$(sum "$T/files/$n")"; done

# package NAME [p4203]: what the customizer makes, from the one or the other parking aid
package() {
    d=$T/$1/mod/a4carmenu; mkdir -p "$d"; cp "$ROOT/sd_package/mod/command.sh" "$T/$1/mod/"; cp "$ROOT/sd_package/mod/a4carmenu/sha256.py" "$d/"
    for n in $NAMES; do cp "$T/files/$n" "$d/$n.orig.kzb"; echo "look $1 $n" > "$d/$n.mod.kzb"; done
    [ -z "${2:-}" ] || cp "$T/files/$O.p4203" "$d/$O.orig.kzb"
    ROOT="$ROOT" D="$T/$1/mod" IN="$T/custom.sh" node --input-type=module -e '
        import { readFileSync, writeFileSync } from "node:fs";
        const { ROOT, D, IN } = process.env, { customScript, originalsFrom, sha256 } = await import(ROOT + "/web/js/pack.js");
        const names = ["MEKKA_COMPASS", "OPS", "CARMENU", "MAINWIZARD"].map((n) => n + "_AU371"), read = (n) => new Uint8Array(readFileSync(D + "/a4carmenu/" + n + ".kzb")), script = readFileSync(IN, "utf8");
        const also = { OPS_AU371: script.match(/OPS_AU371\) ALSO=([0-9a-f]{64})/)[1] }, shas = {};
        for (const n of names) shas[n] = await sha256(read(n + ".mod"));
        writeFileSync(D + "/custom.sh", customScript(script, "AU371", shas, "test", "", "", "", await originalsFrom({ also }, { OPS_AU371: read("OPS_AU371.orig") })));'
}
package old; package new p4203; package newer p4203
check "a package from MU1326 says nothing" "$(grep -c '^MADEFROM= ' "$T/old/mod/custom.sh")" 1
check "a package from MU1168 says so" "$(grep -c "^MADEFROM=\"$O:$(sum "$T/files/$O.p4203")\" " "$T/new/mod/custom.sh")" 1

export A4_TDIR=$T/unit A4_WAIT=0 A4_MP=$P A4_SYNC=true A4_LSD=$T/lsd A4_OWNKEEP=$T/persist A4_BOOTPLAY=$T/none A4_BOOTDIR=$T/none A4_MENU=$T/none
stock() { for n in $NAMES; do cp "$T/files/$n" "$T/unit/$n.kzb"; done; [ -z "${1:-}" ] || cp "$T/files/$O.p4203" "$T/unit/$O.kzb"; }
card() { rm -rf "$T/card"; mkdir "$T/card"; use "$1"; }                                   # a new card
use() { rm -rf "$T/card/mod"; cp -R "$T/$1/mod" "$T/card/mod"; }                             # the same card with another package
run() { echo "$1" > "$T/card/mod/a4carmenu/MODE"; "$SH" "$T/card/mod/command.sh" > "$T/out" 2>&1; echo $?; }
said() { grep -q "$1" "$T/out" && echo yes || echo no; }
ops() { cat "$T/unit/$O.kzb"; }
car() { cat "$T/unit/CARMENU_AU371.kzb"; }
BK=$T/card/a4carmenu_backup

stock p4203; card new
check "backup rc" "$(run backup)" 0; check "backup: Audi's" "$(said "$O: original")" yes; check "backup: not another mod's" "$(ls "$BK/left_out.txt" 2>/dev/null)" ""
check "backup: its own version" "$(cat "$BK/$O.kzb")" "audi P4203 $O"; check "backup changes nothing" "$(ops) $(car)" "audi P4203 $O audi CARMENU_AU371"
check "install rc" "$(run install)" 0; check "installed" "$(ops)" "look new $O"; check "nothing left out" "$(said 'eft as')" no
check "install again" "$(run install) $(grep -c 'already up to date' "$T/out")" "0 4"
use newer; check "another look rc" "$(run install)" 0; check "another look" "$(ops)" "look newer $O"
rm "$T/card/mod/a4carmenu/$O.orig.kzb"; check "restore from the backup rc" "$(run restore)" 0; check "restore: its own version" "$(ops) $(car)" "audi P4203 $O audi CARMENU_AU371"
use new; run install >/dev/null; rm -rf "$BK"; check "a card that remembers nothing: rc" "$(run restore)" 0; check "a card that remembers nothing" "$(ops)" "audi P4203 $O"

# a look from the other firmware's file: the parking aid stays, the rest is installed
stock p4203; card old; check "MU1326's look on MU1168: rc" "$(run install)" 0; check "MU1326's look on MU1168" "$(ops) $(car)" "audi P4203 $O look old CARMENU_AU371"
check "its own version is saved all the same" "$(cat "$BK/$O.kzb")" "audi P4203 $O"
check "says why" "$(said "look was made from another firmware's files): $O")" yes; check "restore after it" "$(run restore) $(ops) $(car)" "0 audi P4203 $O audi CARMENU_AU371"
stock p4203; card old; check "restore with the other firmware's package" "$(run restore) $(ops)" "0 audi P4203 $O"
stock; card new; check "MU1168's look on MU1326: rc" "$(run install)" 0; check "MU1168's look on MU1326" "$(ops) $(car)" "audi $O look new CARMENU_AU371"
stock p4203; card new; run install >/dev/null; use old; check "after a look of its own: rc" "$(run install)" 0; check "after a look of its own" "$(ops) $(car)" "look new $O look old CARMENU_AU371"
check "and back" "$(run restore) $(ops)" "0 audi P4203 $O"

# MU1326 as before
stock; card old; check "MU1326: install" "$(run install) $(ops)" "0 look old $O"; check "MU1326: restore" "$(run restore) $(ops)" "0 audi $O"
# one card in two cars: each gets its own back
stock p4203; card new; run install >/dev/null; cp "$T/unit/$O.kzb" "$T/first"; stock; use old; run install >/dev/null; check "two cars: the second" "$(ops)" "look old $O"
rm "$T/card/mod/a4carmenu/$O.orig.kzb"; check "two cars: the second back" "$(run restore) $(ops)" "0 audi $O"
cp "$T/first" "$T/unit/$O.kzb"
check "two cars: first backup available for the app" "$(run backup) $(cat "$BK/$O.kzb")" "0 audi P4203 $O"
check "two cars: the first back" "$(run restore) $(ops)" "0 audi P4203 $O"
# another mod's file stays another mod's
stock p4203; echo other > "$T/unit/$O.kzb"; card new; check "another mod's: rc" "$(run install)" 0; check "another mod's" "$(ops) $(said "another mod's): $O")" "other yes"

# a look from the phone (MODE wifi, the order is there already): the server passes on what the phone says
phone() {   # phone PACKAGE [FROM]
    stock p4203; card old; L=$T/card/a4carmenu_look; mkdir "$L"; : > "$T/card/mod/a4carmenu/server.py"; mkdir "$T/card/mod/a4carmenu/web"; : > "$T/card/mod/a4carmenu/web/index.html"
    echo "CAR AU371" > "$L/order.txt"
    for n in $NAMES; do cp "$T/$1/mod/a4carmenu/$n.mod.kzb" "$L/"; echo "MSHA $n $(sum "$L/$n.mod.kzb")" >> "$L/order.txt"; done
    [ -z "${2:-}" ] || echo "FROM $O $2" >> "$L/order.txt"; echo "DO install end" >> "$L/order.txt"
    A4_GO=1; export A4_GO; r=$(run wifi); unset A4_GO; echo "$r $(ops)"
}
check "phone: its own version" "$(phone new "$(sum "$T/files/$O.p4203")")" "0 look new $O"
check "phone: MU1326's, or an older page" "$(phone old)" "0 audi P4203 $O"
use new; check "phone: restore with the card" "$(run restore) $(ops) $(car)" "0 audi P4203 $O audi CARMENU_AU371"

echo "two originals ($SH): $pass passed, $failn failed"
[ "$failn" = 0 ]
