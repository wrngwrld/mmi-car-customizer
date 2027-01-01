#!/bin/sh
# Host test of the own menus: a customizer package with them, installed, replaced, removed, restored; and problems.
# Needs node, files/*.kzb and files/menu_background.png.  usage: tests/test_own_menus.sh [/bin/ksh]
set -u
ROOT=$(cd "$(dirname "$0")/.." && pwd)
SH=${1:-/bin/sh}
T=$(mktemp -d); trap 'chmod -R u+w "$T"; rm -rf "$T"' EXIT
mkdir -p "$T/card" "$T/unit" "$T/lsd/jars" "$T/persist" "$T/one" "$T/two" "$T/none"
node "$ROOT/tests/make_web_package.mjs" "$T/one" '{"menus":"front"}' >/dev/null & a=$!
node "$ROOT/tests/make_web_package.mjs" "$T/two" '{"menus":"horizon","paint":"#1f4f9a"}' >/dev/null & b=$!
node "$ROOT/tests/make_web_package.mjs" "$T/none" '{}' >/dev/null & c=$!
node "$ROOT/tests/make_web_package.mjs" "$T/a3" '{"menus":"front"}' AU373 >/dev/null & d=$!
wait $a && wait $b && wait $c && wait $d || exit 1
P=$(command -v python3); sum() { "$P" "$ROOT/sd_package/mod/a4carmenu/sha256.py" "$1"; }
export A4_TDIR=$T/unit A4_WAIT=0 A4_MP=$P A4_LSD=$T/lsd A4_OWNKEEP=$T/persist A4_JXE=$T/lsd.jxe
J=$T/lsd/jars/own_menus.jar; PICS=$T/lsd/own_menus
pass=0; failn=0
check() { if [ "$2" = "$3" ]; then pass=$((pass+1)); else failn=$((failn+1)); echo "FAIL: $1 (got $2, want $3)"; fi; }
# the script knows the MMI's own program by its checksums: here made-up files take its place
echo program > "$T/lsd.jxe"; echo start > "$T/lsd/lsd.sh"; echo audi > "$T/lsd/jars/other.jar"
for p in one two none; do
    f=$T/$p/mod/custom.sh
    sed -e "s/8cd5994945fca9d983b268baa05c6ecad597fd2f99feaa2e83e831533e16fb48/$(sum "$T/lsd.jxe")/" -e "s/48e3e5f15deec90bf2dffeb671acc1562b4a337d4a3c00403ba3849857d439b2/$(sum "$T/lsd/lsd.sh")/" "$f" > "$f.new" && mv "$f.new" "$f"
done
use() { chmod -R u+w "$T/card"; rm -rf "$T/card/mod"; cp -R "$1/mod" "$T/card/mod"; }
run() { echo "$1" > "$T/card/mod/a4carmenu/MODE"; "$SH" "$T/card/mod/command.sh" > "$T/out" 2>&1; echo $?; }
said() { grep -q "$1" "$T/out" && echo yes || echo no; }
there() { [ -f "$J" ] && [ -f "$PICS/b_menu.png" ] && [ ! -f "$J.new" ] && [ ! -f "$PICS/own_menus.jar" ] && echo yes || echo no; }
gone() { [ ! -e "$J" ] && [ ! -e "$J.new" ] && [ ! -e "$PICS" ] && [ "$(ls "$T/lsd/jars")" = other.jar ] && echo yes || echo no; }
for n in MEKKA_COMPASS OPS ARA CARMENU MAINWIZARD; do cp "$ROOT/files/${n}_AU492.orig.kzb" "$T/unit/${n}_AU492.kzb"; done

use "$T/one"
check "backup rc" "$(run backup)" 0; check "backup installs nothing" "$(gone)" yes
check "install rc" "$(run install)" 0; check "installed" "$(there)" yes; check "says how to change it" "$(said 'MMI settings, Design')" yes
check "all typefaces are in one file" "$(ls "$PICS" | grep ttf)" fonts.ttf; check "starts with Front" "$(cat "$PICS/own.txt")" theme=1
check "Horizon's lamps" "$(grep -c '^c_lamp_[a-z0-9]*=[0-9]* [0-9]*$' "$PICS/lamps.txt")" 18
check "designs with reversing lights" "$(sed -n 's/^\([a-l]\)_.*_reverse=.*/\1/p' "$PICS/lamps.txt" | sort -u | tr -d '\n')" cefghijkl
check "designs with an indicator" "$(sed -n 's/^\([a-i]\)_.*_left[1-6]*=.*/\1/p' "$PICS/lamps.txt" | sort -u | tr -d '\n')" abcefghi
check "designs with low and high beams" "$(for l in low high; do sed -n "s/^\([a-l]\)_.*_$l=.*/\1/p" "$PICS/lamps.txt" | sort -u | tr -d '\n'; done)" abcefghijklabcefghijkl
check "the lamps in Audi's main menu" "$(grep -c '^Audi_menu_[a-z_]*=[0-9]* [0-9]*\( -*1\)*$' "$PICS/lamps.txt")" 12
check "nothing but places in the list" "$(grep -v '^Audi_menu_\|^Audi_p[0-9]*r*_\|^page_' "$PICS/lamps.txt" | grep -vcE '^([a-l]_[a-z0-9_]*=[0-9]+ [0-9]+( -?1)?|k_(frame|small|mark[12])=-?[0-9]+ -?[0-9]+)$')" 0   # Tunnel's frames: from where all lines meet
check "the lamps on the 3D car: drive select, the start page, a page without a picture" "$(grep -c '^page_\(drive\|0_Default_Position\|Klima\|Aussenbeleuchtung\)=Audi_p[0-9]*$' "$PICS/lamps.txt")" 4
check "none where a picture covers the car" "$(grep -c '^page_\(Reifendruckkontrolle\|Oelstand\|HUD\)=' "$PICS/lamps.txt")" 0
missing=; for n in $(sed '/^page_/d; /^j_foot[0-9]*=/d; s/=.*//' "$PICS/lamps.txt"); do [ -f "$PICS/$n.png" ] || missing="$missing $n"; done; check "every lamp's picture" "$missing" ""
cp "$PICS/b_menu.png" "$T/before.png"; printf '#Mon Dec 28\nstarts=3\ntheme=5\n' > "$T/persist/own_theme.txt"
use "$T/two"; check "another look rc" "$(run install)" 0; check "another look is there" "$(there)" yes
check "its pictures" "$(cmp -s "$PICS/b_menu.png" "$T/before.png" && echo old || echo new)" new
check "the design chosen in the MMI stays, the count begins again" "$(tr '\n' ' ' < "$T/persist/own_theme.txt")$(ls "$T/persist")" "theme=5 starts=0 own_theme.txt"
printf 'theme=12\n' > "$T/persist/own_theme.txt"; run install >/dev/null; check "the newest design stays too" "$(tr '\n' ' ' < "$T/persist/own_theme.txt")" "theme=12 starts=0 "
printf 'theme=13\n' > "$T/persist/own_theme.txt"; check "a broken choice rc" "$(run install)" 0; check "a broken choice goes" "$(cat "$PICS/own.txt") $(ls "$T/persist")" "theme=3 "
echo "1 lamp" > "$T/persist/own_lights.txt"; : > "$T/card/mod/a4carmenu/LIGHTS"
check "install again rc" "$(run install)" 0; check "lamps' record on the card" "$(cat "$T/card/a4carmenu_lights.txt") $(ls "$T/persist" | grep -c lights)" "1 lamp 0"; check "recording on" "$(ls "$PICS/record.txt" 2>/dev/null)" "$PICS/record.txt"
use "$T/none"; check "a look without them rc" "$(run install)" 0; check "a look without them: gone" "$(gone)" yes
use "$T/one"; run install >/dev/null; check "back again" "$(there)" yes
check "restore rc" "$(run restore)" 0; check "restore: gone" "$(gone) $(ls "$T/persist")" "yes "; check "restore twice rc" "$(run restore)" 0

# problems: the look is installed all the same, the menus stay Audi's
ok() { check "$1: rc" "$(run install)" 0; check "$1: gone" "$(gone)" yes; check "$1: says so" "$(said "own menus: not installed, the menus are Audi's")" yes; check "$1: the car is installed" "$(cmp -s "$T/unit/CARMENU_AU492.kzb" "$T/card/mod/a4carmenu/CARMENU_AU492.mod.kzb" && echo yes)" yes; }
printf x >> "$T/card/mod/a4carmenu/own_menus.pack"; ok damaged
use "$T/one"; rm "$T/card/mod/a4carmenu/own_menus.pack"; ok missing
use "$T/one"; echo other > "$T/lsd.jxe"; ok "other firmware"; echo program > "$T/lsd.jxe"
use "$T/one"; run install >/dev/null; echo other > "$T/lsd.jxe"; check "other firmware later: still removed" "$(run restore) $(gone)" "0 yes"; echo program > "$T/lsd.jxe"
use "$T/one"; chmod a-w "$T/lsd/jars"; ok "jars folder read-only"; chmod u+w "$T/lsd/jars"
use "$T/one"; head -c 200000 "$T/card/mod/a4carmenu/own_menus.pack" > "$T/cut"; mv "$T/cut" "$T/card/mod/a4carmenu/own_menus.pack"
f=$T/card/mod/custom.sh; sed "s/^OWNSHA=.*/OWNSHA=$(sum "$T/card/mod/a4carmenu/own_menus.pack")/" "$f" > "$f.new" && mv "$f.new" "$f"; ok "pack ends early"

# the A3 Sportback: for its own firmware, with the width of its screen
rm -rf "$T/lsd/jars/own_menus.jar" "$PICS" "$T/persist"/* "$T/unit"/*; for n in MEKKA_COMPASS OPS CARMENU MAINWIZARD; do cp "$ROOT/files/${n}_AU373.orig.kzb" "$T/unit/${n}_AU373.kzb"; done
use "$T/a3"; ok3() { check "A3, $1: rc" "$(run install)" 0; check "A3, $1: gone" "$(gone)" yes; check "A3, $1: says so" "$(said 'not the one of MHI2_ER_AU37x_P5089 MU1326')" yes; }
ok3 "the A4's program"
f=$T/a3/mod/custom.sh; sed -e "s/6aae98bbbcdd68b03fef4499d31a90205dcf9954459f3ef9a3df02ee937b4423/$(sum "$T/lsd.jxe")/" -e "s/d4527c054aad325587553269f2d93da70f9f3df7cc00b331921b37533dc9d0b3/$(sum "$T/lsd/lsd.sh")/" "$f" > "$f.new" && mv "$f.new" "$f"
use "$T/a3"; check "A3: install rc" "$(run install)" 0; check "A3: twelve designs" "$(ls "$PICS" | grep -c '^[a-l]_menu\.png$')" 12
check "A3: jar, design, screen" "$([ -f "$J" ] && echo jar) $(cat "$PICS/own.txt") $(grep screen "$PICS/lamps.txt")" "jar theme=1 screen=800"; check "A3: says where to choose" "$(said 'settings, Design')" "yes"
check "A3: restore rc" "$(run restore)" 0; check "A3: restore: gone" "$(gone)" yes
# the same A3 with the US program (MU1484): installed too, a third program is not
echo "us program" > "$T/lsd.jxe"; ok3 "a program nobody knows"
sed "s/ab836c3413e0045a0ec738e8364ff43698f0bcffa0014587e602905ae633d457/$(sum "$T/lsd.jxe")/" "$f" > "$f.new" && mv "$f.new" "$f"
use "$T/a3"; check "A3, US: install rc" "$(run install)" 0; check "A3, US: installed" "$([ -f "$J" ] && echo jar) $(ls "$PICS" | grep -c '^[a-l]_menu\.png$')" "jar 12"
echo program > "$T/lsd.jxe"; check "A3, Europe with the same package" "$(run install) $([ -f "$J" ] && echo jar)" "0 jar"
rm "$T/lsd.jxe"; ok3 "no program found"; echo other > "$T/lsd/lsd.sh"; echo "us program" > "$T/lsd.jxe"; ok3 "another start script"

# MU1168's two files belong together. Neither mixed pair should enable the menu module.
echo "p4203 program" > "$T/lsd.jxe"
echo "p4203 start" > "$T/lsd/lsd.sh"
sed -e "s/^P4203_JXE=.*/P4203_JXE=$(sum "$T/lsd.jxe")/" -e "s/^P4203_START=.*/P4203_START=$(sum "$T/lsd/lsd.sh")/" "$f" > "$f.new" && mv "$f.new" "$f"
use "$T/a3"
check "MU1168: install" "$(run install) $(there)" "0 yes"
echo program > "$T/lsd.jxe"
ok3 "MU1326 program with MU1168 start"
echo "p4203 program" > "$T/lsd.jxe"
echo start > "$T/lsd/lsd.sh"
check "MU1168 program with MU1326 start" "$(run install) $(gone)" "0 yes"

echo "own menus ($SH): $pass passed, $failn failed"
[ "$failn" = 0 ]
