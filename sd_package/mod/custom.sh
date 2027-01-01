#!/bin/sh
# M.I.B. -> Advanced Settings -> Run Custom Script: your car in your look on all MMI screens: Audi A4 (B9),
# A5 (F5), Q2, Q5 (FY) and Q7 (4M). Every MMI has the files of all cars, so the script cannot tell which one it is in: CAR below says it.
#
#   mod/a4carmenu/MODE = install  -> the modified files in this package
#   mod/a4carmenu/MODE = restore  -> Audi's original files
#   mod/a4carmenu/MODE = wifi     -> the customizer on your phone, over the car's Wi-Fi (needs the Wi-Fi card, wifi_card/)
#   mod/a4carmenu/MODE = backup   -> only copy the unit's original files to the card (changes nothing on the
#                                    unit; for the customizer, works without any .kzb on the card)
#
# MU1329 (A4 family), MU1168, MU1326 and MU1484 (A3 family). Check each original or installed file by SHA-256.
# Before the first install the unit's own files are saved to <card>/a4carmenu_backup/.
# Writes go to a temporary name, are checked, and only then replace the real file.
# Everything is logged to <card>/a4carmenu_log.txt.
# QNX 6.5 /bin/sh is ksh (pdksh): portable subset only.
set -u
PATH=/proc/boot:/bin:/usr/bin:/usr/sbin:/sbin:/mnt/app/armle/bin:/mnt/app/armle/usr/bin:/mnt/app/armle/sbin:/mnt/app/armle/usr/sbin:$PATH
export PATH
unset LD_PRELOAD
if [ "${1:-}" = --wifi-only ]; then
    # The settings page reads our output through a pipe. Losing it must never
    # interrupt a write, verification or rollback, including after a card update.
    trap '' PIPE HUP
    unset LD_LIBRARY_PATH A4_GO
fi

case $0 in */*) D=${0%/*} ;; *) D=. ;; esac
D=$(cd "$D" && pwd) || exit 1

TDIR=${A4_TDIR:-/mnt/app/eso/hmi/lsd/kzbs/HMISystemEvoHigh}

# The files live on the MMX.  Forward a launch on the RCC.
if [ -z "${A4_TDIR:-}" ] && [ ! -d /mnt/app/eso/hmi/lsd ] && [ -d /net/mmx/mnt/app/eso/hmi/lsd ]; then
    exec on -f mmx /bin/sh "$D/custom.sh" ${1+"$@"}
fi
# The A3 / S3's firmware keeps the car files in the folder of the smaller screen (800 x 480)
if [ -z "${A4_TDIR:-}" ] && [ ! -d "$TDIR" ] && [ -d "${TDIR}Scale" ]; then TDIR=${TDIR}Scale; fi

# The car this package is for (the customizer fills in the one that was chosen); backup mode copies all cars' files.
CAR=AU492
CARS="AU492 AU491 AU496 AU493 AU494 AU495 AU276 AU426 AU736 AU370 AU371 AU373 AU375"
# car C: sets NAMES and LABEL. Compass, parking aid, trailer assist, car menu + drive select, main menu (needed at
# start-up: last)
car() {
    NAMES="MEKKA_COMPASS_$1 OPS_$1 ARA_$1 CARMENU_$1 MAINWIZARD_$1"
    case $1 in
        AU496) NAMES="MEKKA_COMPASS_$1 OPS_AU492 ARA_$1 CARMENU_$1 MAINWIZARD_$1" ;;      # the allroad has no parking aid file of its own
        AU276) NAMES="MEKKA_COMPASS_$1 OPS_$1 CARMENU_$1 MAINWIZARD_$1" ;;                # no trailer assist
        AU370|AU371|AU373|AU375) NAMES="MEKKA_COMPASS_$1 OPS_$1 CARMENU_$1 MAINWIZARD_$1" ;;      # the A3: no trailer assist
    esac
    case $1 in
        AU492) LABEL="A4 Avant" ;;
        AU491) LABEL="A4 sedan" ;;
        AU496) LABEL="A4 allroad" ;;
        AU493) LABEL="A5 Sportback" ;;
        AU494) LABEL="A5 Coupe" ;;
        AU495) LABEL="A5 Cabriolet" ;;
        AU276) LABEL="Q2" ;;
        AU426) LABEL="Q5" ;;
        AU736) LABEL="Q7" ;;
        AU370) LABEL="A3 3-door" ;;
        AU371) LABEL="A3 sedan" ;;
        AU373) LABEL="A3 Sportback" ;;
        AU375) LABEL="A3 Cabriolet" ;;
    esac
}
car $CAR
# The A5 Sportback's car menu file on the same unit: backup mode copies it (it is never changed); the
# customizer takes the A5 wheels from it.
DONOR=CARMENU_AU493
DSHA=345aae679ff08f628111e69cb6ec9bd90a8db1f5a9dd83ecedd2b33781b056a3
# Audi's boot animations for these cars (backup mode copies them for the customizer), and the one the MMI plays:
# only replaced if the package has one (boot.canim; BSHA is its SHA-256, filled in by the customizer).
BOOTS="A4_avant_NavigationPlus:e32fb21b6e5090d074f6868b05003c72c3d90cd57aa1a3e0f05c2be857db3e1c A4_avant_quattro_NavigationPlus:4f94bf4561dba8cdbb5105ddf4a1b0818dfcea75a7540804df870a9be44b407a A4_NavigationPlus:e21641490f3ae1c3951afa54db5640a6eb058d52cde86d04093c19ff848b4f5f A4_quattro_NavigationPlus:ab410373c46d6cf546698319b6df46155fe996f1a9c061179636c41c83a0122a A4_allroad_quattro_NavigationPlus:08c0d5485012e258212e48a2e814a426a1a688f55a6a2a54c473dfde3cf85a96 A5_NavigationPlus:db75657b9a64eb1cb39181ef6b4c13cfe56864fa56fd43227bc80d69501d7460 A5_quattro_NavigationPlus:fc8b89795cf292458e0633fcaefffa684eb4b14e8926cfd2a31fa1e0e4964fec Q2_NavigationPlus:ca9e9a31dfe8694c98c0ffb014d1f1121331397a2e68be33b60548b93f7c868f Q2_quattro_NavigationPlus:e6d372860a13f3602319a6fa2e7ee155b44db256f74e556e05c340a2706a8357 Q5_NavigationPlus:dee071cea6f4a9a287c898642bd00f5129a04def704df9c1ffef08b3befa0e9f Q5_quattro_NavigationPlus:08dbb005398fbf4070942bdf686e1d5cc76b035cb0b10e07abb836ce62d83722 Q7_quattro_NavigationPlus:66ff25992a3da6fd98e7a5bd82fbfbe6c7681ac47f7a8bef4374331420313e74 A3_3_Tuerer_NavigationPlus:31603d70396ceb35d709fe42d013d0063eb59fc4e659d9275d76a9c924826c3b A3_3_Tuerer_quattro_NavigationPlus:1d34bdf0febd21bbfdfe823c3a596070b8e0e6dfe0f0aae946c774f76205e162 S3_3_Tuerer_quattro_NavigationPlus:684a4a07484e4e1e61950f4d50f5582a9259e5932540e122ee6136f6a2773b08 RS3_5_Tuerer_quattro_NavigationPlus:a016a864cfe3c52dc1b57189a8a8cdbdebbc2cb697ef2cc17d9f0fa91c848214 A3_5_Tuerer_gtron_NavigationPlus:4f0512db00609da00253710dc519ae9b414dff2de78a6c4a230b28ac4debc34e"
BOOTDIR=${A4_BOOTDIR:-/mnt/app/eso/hmi/splashscreen}
[ -d "$BOOTDIR" ] || BOOTDIR=/eso/hmi/splashscreen
BOOTPLAY=${A4_BOOTPLAY:-/mnt/persist/var/splash.canim}
BSHA=
# The background of the menus, main menu and drive select among them: only changed if the package has one
# (menu_background.mod.png; MENUSHA is its SHA-256, filled in by the customizer). MENUO: Audi's.
MENUPIC=${A4_MENU:-/mnt/app/eso/hmi/lsd/images/HMISystemEvoHigh/27.png}
MENUO=549eb36026521ab6aaf5de27d7e9a6d6bfe27812e10e9e8bb288b614ae243dee
MENUSHA=
# The own menus (Front, Silhouette, Horizon and the others): only installed if the package has them (own_menus.pack; OWNSHA is its SHA-256, filled in
# by the customizer). One program file more in a folder from which Audi's start script loads every .jar, and a folder of pictures: no
# file of Audi's is changed, and without own_menus.jar the menus are Audi's. FWS: the program it was made for, else it is not installed; FWA3: the A3's,
# of MU1326 (Europe) or MU1484 (US), whose lsd.sh is the same. MU1168 has its own pair.
LSD=${A4_LSD:-/mnt/app/eso/hmi/lsd}; OWNKEEP=${A4_OWNKEEP:-/mnt/persist/var}
FWS="${A4_JXE:-/ifs/lsd.jxe}:8cd5994945fca9d983b268baa05c6ecad597fd2f99feaa2e83e831533e16fb48 $LSD/lsd.sh:48e3e5f15deec90bf2dffeb671acc1562b4a337d4a3c00403ba3849857d439b2"
FWA3="${A4_JXE:-/ifs/lsd.jxe}:6aae98bbbcdd68b03fef4499d31a90205dcf9954459f3ef9a3df02ee937b4423|ab836c3413e0045a0ec738e8364ff43698f0bcffa0014587e602905ae633d457 $LSD/lsd.sh:d4527c054aad325587553269f2d93da70f9f3df7cc00b331921b37533dc9d0b3"
P4203_JXE=212546c2ae83858a46193122966d59e5484d96a5352cd182e17974a664e2d724
P4203_START=b51787170dd215d3877f8247b2cf2c23f3ef69feb31a74dd41ae0557a557a34a
OWNSHA=
LOOK=              # folder of a look that came from the phone (MODE wifi)
MADEFROM=          # "NAME:SHA256 ...", filled in by the customizer: which of Audi's versions a look was drawn into, if it is not the first (OSHA)
# which_original NAME: Audi has two versions of this file (OSHA and ALSO). OSHA becomes the one of this unit, OTHER the other one: the file
# itself says it, a modified one by what was noted when it was installed, or by the package that is here again
which_original() {
    OTHER=$ALSO; onow=$(sha "$TDIR/$1.kzb"); owas=
    case ${onow:-none} in
        "$OSHA") return 0 ;;
        "$ALSO") owas=$ALSO ;;
        *)  [ "$onow" = "$MSHA" ] && owas=$FROM
            [ -f "$INSTALLED" ] && while read -r iname isha; do [ "$iname" = "FROM:$onow" ] && owas=$isha; done < "$INSTALLED" ;;
    esac
    if [ "$owas" = "$ALSO" ]; then OTHER=$OSHA; OSHA=$ALSO; fi
    return 0
}
# info NAME: sets OSHA (original), MSHA (modified), OLD (earlier modified versions that may be installed); if Audi has two versions of the
# file, also OTHER (the one that is not this unit's) and FROM (the one that the look was drawn into)
info() {
    OLD=; ALSO=; OTHER=
    case $1 in
        MEKKA_COMPASS_AU492) OSHA=94882add6a0fd8868cd9a9ed7a74d04c7ec1863fc02d7f79b66d81f7db01efdb
            MSHA=aa1e97bfd2f668ced33e7ffefa5956da1bdc787171cbfada5e6fa4e71efe8b92 ;;
        OPS_AU492) OSHA=a20910067f4e7b56e4b4843faedeb488bd6cda2918c0b10bf56cf9537cfe56a9
            MSHA=196c6dc19f07a3326048def79795fc867c58fe431f3659787642ad798dfffec6 ;;
        ARA_AU492) OSHA=855f1ce3c4d5dc0600aed4f1ee63fd1bc5c0d8cb9e9ea0d71cb2c2e1b175c46b
            MSHA=d71a3b17765f4328c6d1b7506cd47dc4b31436bb41abf16549776c7e21cacc32 ;;
        CARMENU_AU492) OSHA=9f218ed70c5608857b677989610db9e411e436a54948cbcba6bf65e8e34be91f
            MSHA=ebeae056ac8de21d5be0f2bca353ce7dde359cd67c72bc11f2e2752e0ffb44ce ;;
        MAINWIZARD_AU492) OSHA=68d312736968af37d683f37d8df040ec48a9ad389e3752c6422eb9f6b2d999af
            MSHA=ae936fe8da56e3791e894ea240c59786fab2114fdd28e3ad1e5de62a0021cc7a ;;
        # the sedan has no ready-made look: its MSHA are filled in by the customizer
        MEKKA_COMPASS_AU491) OSHA=07365d364e83e6cdc01599734919abdc0ac14b1b618ebfc5bd1bf56db43e1851
            MSHA= ;;
        OPS_AU491) OSHA=b1f0bc9ee135fd88047922456aa6f2d90d753b0fc08790eb4295813ae7b072e0
            MSHA= ;;
        ARA_AU491) OSHA=e1ade055d465a0675058c0f6760bdf4d73ee2dfa8f5dd5c94d9aa18988e56a7d
            MSHA= ;;
        CARMENU_AU491) OSHA=5f3e6e82c059b839061089594c62fc255a136b400245f77b566081433e6839a2
            MSHA= ;;
        MAINWIZARD_AU491) OSHA=5427468fbd17f98596656a322c85f6fb23522db1f5a78a47b189517c6cfa68ce
            MSHA= ;;
        # nor have the others
        MEKKA_COMPASS_AU496) OSHA=c8188f9ab9fc78ccd8898fcfd86e2b77b50228758585deec89ea5bba4818c6ff
            MSHA= ;;
        ARA_AU496) OSHA=d4b35675c91544e76cf82b045aecf0116cb76f165353112ab7849791361952f2
            MSHA= ;;
        CARMENU_AU496) OSHA=494d277d43f6dca0259d1701bce06c33d1dcc3fe35cd6bbebf07381c8566886b
            MSHA= ;;
        MAINWIZARD_AU496) OSHA=0af34d26cdb6c856657f00704b202c186eed71cdd08070bcb97ff453fe7ad678
            MSHA= ;;
        MEKKA_COMPASS_AU493) OSHA=25603f67fee42f54cabc6a864c67b968301365cd9a57ee29ef7affae876e5bf2
            MSHA= ;;
        OPS_AU493) OSHA=fe223eb67e187b83caa33b7b24f08942a130429f50921a27ff0f5004e9696ba9
            MSHA= ;;
        ARA_AU493) OSHA=faf10498589ffc938b445f36beb63fd0294823011bb123cc151670856350f347
            MSHA= ;;
        CARMENU_AU493) OSHA=345aae679ff08f628111e69cb6ec9bd90a8db1f5a9dd83ecedd2b33781b056a3
            MSHA= ;;
        MAINWIZARD_AU493) OSHA=5a853a1dbd6736270960e6dd390d907913b61ec24672a7a4db631765ec925bba
            MSHA= ;;
        MEKKA_COMPASS_AU494) OSHA=74a42f2830184af0d497374f100eadf03f47f7d1a438994d24971857c5b5587c
            MSHA= ;;
        OPS_AU494) OSHA=fc461d6d98839de33089682087b363a7ae45d33b40a65fd615469bf44a17696b
            MSHA= ;;
        ARA_AU494) OSHA=2ea414a7f8ac93740cdd997e00132b9613538aa51473bdd24674041b2f3202ad
            MSHA= ;;
        CARMENU_AU494) OSHA=0228f003d2904a5c9cfcbfbf879bce8b29bf9fdec480df6936a29991b2734f72
            MSHA= ;;
        MAINWIZARD_AU494) OSHA=9d5379b0be8876072a72c0da799623ccc956adec2d58a504ba1fb593eb20881b
            MSHA= ;;
        MEKKA_COMPASS_AU495) OSHA=9cc9fd36f7fdb247953a0c79423e147a8d87485a3385c255be78bd7d7d2aa2b1
            MSHA= ;;
        OPS_AU495) OSHA=461707894d0271d987f40eb09b69d0d3f9250c08c1820cb2c572185a82c9fd71
            MSHA= ;;
        ARA_AU495) OSHA=2ea414a7f8ac93740cdd997e00132b9613538aa51473bdd24674041b2f3202ad
            MSHA= ;;
        CARMENU_AU495) OSHA=42a906c732729522e2cf7eceb0b6cf5e164dba48f804b4fe45b84ad05d160338
            MSHA= ;;
        MAINWIZARD_AU495) OSHA=e545b4c2eee3056578a7e31ebc3a351ba83a4f33ddb76eaf72fa0ec275acb362
            MSHA= ;;
        MEKKA_COMPASS_AU276) OSHA=091bbc6b5f07e59b8cfd09a63188191148dbfabe355b297bc903807c5a9bfa1f
            MSHA= ;;
        OPS_AU276) OSHA=72100d3278a129c353fc9ab3225bd78735e05bde6db19593e0c87757bccf4cdf
            MSHA= ;;
        CARMENU_AU276) OSHA=5210f0b6b022917e3949b485bd0144ca360d106ea30f2c83f3c8500b49846418
            MSHA= ;;
        MAINWIZARD_AU276) OSHA=80c00ea8b22d0c36fe2be8085b0b567b5d6732e8b24afeb410e49ba48348774b
            MSHA= ;;
        MEKKA_COMPASS_AU426) OSHA=ae95c9cdc083b383043475b4141e7bab9328b4536a1713e1c875026b0c7bc410
            MSHA= ;;
        OPS_AU426) OSHA=ce41f4572062634c2605aa1167d98050fd7994f2488ccdf3350c8a91b32a0541
            MSHA= ;;
        ARA_AU426) OSHA=0fdf2493730de3854d98ba2f29c62da267f4cd9b7656636243ed088d59b14830
            MSHA= ;;
        CARMENU_AU426) OSHA=8c5c2df80a02fb945cad2848a88329d74e73f63389ac8b23adda1fefbff5e980
            MSHA= ;;
        MAINWIZARD_AU426) OSHA=fd6e690e8608393390c4632ba6b7d370f8c5cc2cf9f7ec44b8f520c779ed4472
            MSHA= ;;
        MEKKA_COMPASS_AU736) OSHA=83a1a77aad9c76defe4422bebb6a26d1e13499eb73f0b18a0d68bbc09b6b5a46
            MSHA= ;;
        OPS_AU736) OSHA=8754ab0f033d9384e553b77a539686a35e000809b02a15e2d6df10c15120859b
            MSHA= ;;
        ARA_AU736) OSHA=6105cd4a969900556d345c575daae037a800e61c2f1e96a3925ce89a56e60320
            MSHA= ;;
        CARMENU_AU736) OSHA=9085b56f809cf474a0829492c1ef20321af7bc70d42bad8501dce3efbd827e6c
            MSHA= ;;
        MAINWIZARD_AU736) OSHA=6032d32baf14e45c63578c685fe24c582ecbaf86a25725afe0f374c4ffbdcbb5
            MSHA= ;;
        # the A3 (the same files in the Harman MHI2 firmware P5089 and the Delphi one, which has no M.I.B.)
        MEKKA_COMPASS_AU370) OSHA=d19b344d6ec3afd707775afc6dac19f8a33c43356b8c8b7090732e25eecff6ba
            MSHA= ;;
        OPS_AU370) OSHA=ac220c96e39c15f48a53bc55ab3a83717bf926a79558259cfb903aae2871a65c
            MSHA= ;;
        CARMENU_AU370) OSHA=3eaa4f892309a36a4c05d02940d58955715e388873ff901520587d86858031d8
            MSHA= ;;
        MAINWIZARD_AU370) OSHA=607ba8698262bb1acfd82d04fe5706924c2455e4ffaead5bbaa5fa5a8fb0161f
            MSHA= ;;
        MEKKA_COMPASS_AU371) OSHA=d63857db302584bd565c1d26aa2a525dd7cb14fe7a19ae1d95e5bc15cf4851bf
            MSHA= ;;
        OPS_AU371) OSHA=06381929fb432dafaa84aa52172a80df64210c1dad58f708180c7eed59b7dad4
            MSHA= ;;
        CARMENU_AU371) OSHA=9bb86a4f709e877054f6fef36479038f985a8b6d0b26913a06084c1451f19c27
            MSHA= ;;
        MAINWIZARD_AU371) OSHA=d21eb45129d75b9c1844aa34b71056f652adaf8629b60bcea195f75d828f691d
            MSHA= ;;
        MEKKA_COMPASS_AU373) OSHA=6fdfd89ddaff4dbd77df2d15c5b7de723511e8eaa4893e633dfffcba290bb9c6
            MSHA= ;;
        OPS_AU373) OSHA=a070f73d5d080424ff048b31d28e9e306f0fe83842e96a047bb139b20452009a
            MSHA= ;;
        CARMENU_AU373) OSHA=2aa53aa0c6a7670a9fab5196a458bd277b2797b9100ab804288372f05785cddd
            MSHA= ;;
        MAINWIZARD_AU373) OSHA=a4edb38773d018dec856f4cb349ad8ac3ae391e71fdf173b673199a6ee558ac0
            MSHA= ;;
        MEKKA_COMPASS_AU375) OSHA=693dc8928e5547e3818f603cdde1363a8ac7bcd6e6493ba0cc59aaac5e7dc2b0
            MSHA= ;;
        OPS_AU375) OSHA=c4bc19d2f53bfff89a3d95ab2ed190ba9c6fb5712b64223b5c9481ce9d1c959b
            MSHA= ;;
        CARMENU_AU375) OSHA=3e83b326b2055e2936f95ad33a884af93296ad2f4dc95ca36ec618e33579b596
            MSHA= ;;
        MAINWIZARD_AU375) OSHA=94858ead60e3b1f963ba016baaa838608f730b02495fba513481fecb85407b6e
            MSHA= ;;
    esac
    # Audi's other version of a file, of the same size: the parking aid of MHI2_ER_AU37x_P4203 (MU1168)
    case $1 in
        OPS_AU370) ALSO=77d4d40ca46915f375adaf8eaf52e5635215f863c87ee85248e59ce446e78b12 ;;
        OPS_AU371) ALSO=e908e4aba78740aa49849ec356f14163a25acc4900c753aa7d71974c8e5077b5 ;;
        OPS_AU373) ALSO=410b6943da905e388d7fffbace0d83f96fadfcd8edb7bb9e70b316d5db03e03b ;;
        OPS_AU375) ALSO=4630518277ecaf61acb3b66fcff6033111dc2d7f141acef997d665b861a75744 ;;
    esac
    FROM=$OSHA
    for ifrom in $MADEFROM; do [ "${ifrom%%:*}" = "$1" ] && FROM=${ifrom#*:}; done
    # earlier builds of this repo, so a car that has one can be updated or restored
    # (one line each: the hashes are matched between spaces)
    case $1 in
        MEKKA_COMPASS_AU492) OLD="c96b6b993701b951059e7d2128cdfbdcfae02e2ac9f082b1d049a56bf577eaa3" ;;
        OPS_AU492) OLD="54b6fea52561003c8f87a612b8c7dbe72f33deed3a84282d994a9e3e73c84d50" ;;
        ARA_AU492) OLD="cebf24bb4cc59cd4cbed6b852f3ab0fff17b6b3c7b3592156781f5babb727e00" ;;
        CARMENU_AU492) OLD="2eb92d3b6f5c57c38d3fcfb910fcee4f930348f64b57af722848beedda9cecf5 90500439d2fc5b489db339946f24b8fb5f83650d50989d005152bd967c3fcf39 ab6d42409b687bc43a9a1efb7f161daae9292d58b5b348d5c267c1a46cbaa28c cb7f58f4424852dc3203b868cc034016b17f9e047c9584bcc716138f42cd5e77 b554858111d6d059d00ff4e26013ee1e1c741a635f0b89532e07d5b7b376414f 09829bee2968025da0c4c90bb591a5020a68e6f5b9a077dac6347aef04fc9860 b07cc769f9dc8f97bb73e0b406e18eef9fd6c60706d6eda50bbb80a14041aee6 01581b22d5224d675ccca9943f49fcd1a73caf8cfaf324c8efbba68088e524ac" ;;
        MAINWIZARD_AU492) OLD="ae11526a0ba74a6e5882baa630cb99ec1060d5ee8b14a0c5b56ec9c0bf5b2e30 004c72b7621c7e7ddadad657e8ea4eea010e81bf531f2db20d9afae063457a03" ;;
    esac
    case $1 in
        MEKKA_COMPASS_AU491) OLD="" ;;
        OPS_AU491) OLD="" ;;
        ARA_AU491) OLD="" ;;
        CARMENU_AU491) OLD="" ;;
        MAINWIZARD_AU491) OLD="" ;;
        MEKKA_COMPASS_AU496) OLD="" ;;
        ARA_AU496) OLD="" ;;
        CARMENU_AU496) OLD="" ;;
        MAINWIZARD_AU496) OLD="" ;;
        MEKKA_COMPASS_AU493) OLD="" ;;
        OPS_AU493) OLD="" ;;
        ARA_AU493) OLD="" ;;
        CARMENU_AU493) OLD="" ;;
        MAINWIZARD_AU493) OLD="" ;;
        MEKKA_COMPASS_AU494) OLD="" ;;
        OPS_AU494) OLD="" ;;
        ARA_AU494) OLD="" ;;
        CARMENU_AU494) OLD="" ;;
        MAINWIZARD_AU494) OLD="" ;;
        MEKKA_COMPASS_AU495) OLD="" ;;
        OPS_AU495) OLD="" ;;
        ARA_AU495) OLD="" ;;
        CARMENU_AU495) OLD="" ;;
        MAINWIZARD_AU495) OLD="" ;;
        MEKKA_COMPASS_AU276) OLD="" ;;
        OPS_AU276) OLD="" ;;
        CARMENU_AU276) OLD="" ;;
        MAINWIZARD_AU276) OLD="" ;;
        MEKKA_COMPASS_AU426) OLD="" ;;
        OPS_AU426) OLD="" ;;
        ARA_AU426) OLD="" ;;
        CARMENU_AU426) OLD="" ;;
        MAINWIZARD_AU426) OLD="" ;;
        MEKKA_COMPASS_AU736) OLD="" ;;
        OPS_AU736) OLD="" ;;
        ARA_AU736) OLD="" ;;
        CARMENU_AU736) OLD="" ;;
        MAINWIZARD_AU736) OLD="" ;;
        CARMENU_AU370) OLD="" ;;
        MAINWIZARD_AU370) OLD="" ;;
        OPS_AU370) OLD="" ;;
        MEKKA_COMPASS_AU370) OLD="" ;;
        CARMENU_AU371) OLD="" ;;
        MAINWIZARD_AU371) OLD="" ;;
        OPS_AU371) OLD="" ;;
        MEKKA_COMPASS_AU371) OLD="" ;;
        CARMENU_AU373) OLD="" ;;
        MAINWIZARD_AU373) OLD="" ;;
        OPS_AU373) OLD="" ;;
        MEKKA_COMPASS_AU373) OLD="" ;;
        CARMENU_AU375) OLD="" ;;
        MAINWIZARD_AU375) OLD="" ;;
        OPS_AU375) OLD="" ;;
        MEKKA_COMPASS_AU375) OLD="" ;;
    esac
    # and whatever this card installed before (e.g. other colours made with the customizer)
    if [ -f "$INSTALLED" ]; then
        while read -r iname isha; do
            [ "$iname" = "$1" ] && OLD="$OLD $isha"
        done < "$INSTALLED"
    fi
    # a look from the phone: its checksum takes the place of the ready-made one
    if [ -n "$LOOK" ]; then
        OLD="$OLD $MSHA"; MSHA=; FROM=$OSHA
        while read -r ikey iname isha; do
            [ "$iname" = "$1" ] && case $ikey in MSHA) MSHA=$isha ;; FROM) FROM=$isha ;; esac
        done < "$LOOK/order.txt"
    fi
    [ -z "$ALSO" ] || which_original "$1"
    return 0
}
PKG=$D/a4carmenu
CARD=${D%/mod}
MODE=$(cat "$PKG/MODE" 2>/dev/null) || MODE=
# The settings entry must never start an unattended install or restore.
if [ "${1:-}" = --wifi-only ] && [ "$MODE" != wifi ]; then
    echo "FAILED: Wi-Fi card required"
    exit 1
fi
case $MODE in *wifi*) MODE=wifi ;; *restore*) MODE=restore ;; *install*) MODE=install ;; *backup*) MODE=backup ;; *) MODE= ;; esac
GO=${A4_GO:-}; unset A4_GO       # MODE wifi: goes on with an order from before the card's update

# The card may be mounted read-only: remount the mount point that holds it.
# Subshell: a failed redirection prints an error (and can end the shell) otherwise.
can_write() { ( : > "$1/.a4carmenu_write_test" ) 2>/dev/null && rm -f "$1/.a4carmenu_write_test"; }
if ! can_write "$CARD"; then
    for m in "$CARD" /fs/sda0 /fs/sdb0 /net/mmx/fs/sda0 /net/mmx/fs/sdb0; do
        [ -d "$m/mod/a4carmenu" ] || continue
        mount -uw "$m" 2>/dev/null
        can_write "$m" && { CARD=$m; break; }
    done
fi
LOG=$CARD/a4carmenu_log.txt
say() {
    # A closed display is optional. Isolate even a shell that exits on EPIPE.
    ( echo "$*" ) 2>/dev/null || exec >/dev/null 2>&1
    ( echo "$*" >> "$LOG" ) 2>/dev/null
}
fail() { say "FAILED: $*"; say "Nothing was changed."; exit 1; }

say ""
say "=== MMI car customizer $MODE $(cat "$PKG/VERSION" 2>/dev/null) $(date 2>/dev/null)"
[ -n "$MODE" ] || fail "mod/a4carmenu/MODE must say install, restore, backup or wifi"

# M.I.B. ships micropython; other M.I.B. scripts use it the same way.
mp=${A4_MP:-}
if [ -z "$mp" ]; then
    for c in "$CARD/apps/sbin/beta/micropython" /fs/sda0/apps/sbin/beta/micropython /fs/sdb0/apps/sbin/beta/micropython "$(command -v micropython 2>/dev/null)"; do
        [ -n "$c" ] && [ -f "$c" ] && { mp=$c; break; }
    done
fi
[ -n "$mp" ] || fail "micropython from M.I.B. not found on the card"
sha() { "$mp" "$PKG/sha256.py" "$1" 2>/dev/null; }
# Flush to disk if the unit has sync (the RCC has none, the MMX is not confirmed): never a reason to stop.
flush() { ${A4_SYNC:-sync} 2>/dev/null; return 0; }      # A4_SYNC: host tests only

# restart_mmi: the clean way (the same command as the CarPlay mod of luka-dev/mib2q-carplay-rgi)
restart_mmi() {
    RESTART=${A4_RESTART:-}         # host tests only
    if [ -z "$RESTART" ] && [ -z "${A4_TDIR:-}" ] && [ -f /net/rcc/usr/apps/mib2_ioc_flash ]; then
        RESTART="on -f rcc /usr/apps/mib2_ioc_flash reboot"
    fi
    if [ -n "$RESTART" ]; then
        flush; sleep "${A4_WAIT:-3}"
        $RESTART >/dev/null 2>&1 || say "It could not be restarted from here. Please restart the MMI."
    else
        say "Please restart the MMI${1:-}."
    fi
}

# What the car said about its lamps (test versions write it down): from the MMI's own memory onto the card. The menus may be writing just
# now: they get a new file, and one that could not be copied waits for the next time.
lamps_out() {
    lo=$OWNKEEP/own_lights.txt
    for lt in 1 2; do
        [ -f "$lo" ] || [ -f "$lo.out" ] || return 0
        [ -n "${A4_LSD:-}" ] || mount -uw /mnt/persist 2>/dev/null
        [ -f "$lo.out" ] || mv "$lo" "$lo.out" 2>/dev/null || return 0
        ( cat "$lo.out" >> "$CARD/a4carmenu_lights.txt" ) 2>/dev/null || return 0
        rm -f "$lo.out"; flush; say "what the car said about its lamps: a4carmenu_lights.txt on the card"
        [ ! -f "$lo.out" ] || return 0
    done
}

BK=$CARD/a4carmenu_backup
STAT=$CARD/a4carmenu_status.txt         # MODE wifi: which file is Audi's and which is ours, for the Tools page
[ "$MODE" = wifi ] && [ -z "$GO" ] && ( : > "$STAT" ) 2>/dev/null
stat() { [ "$MODE" = wifi ] && ( echo "$*" >> "$STAT" ) 2>/dev/null; return 0; }
INSTALLED=$BK/installed_sha256.txt      # "NAME SHA256" of every file this card installed

# source NAME: sets SRC and WANT for this MODE, non-zero if the card has no good copy
source_for() {
    if [ "$MODE" = install ]; then
        SRC=${LOOK:-$PKG}/$1.mod.kzb; WANT=$MSHA
    else
        SRC=$PKG/$1.orig.kzb; WANT=$OSHA
        [ "$(sha "$SRC")" = "$OSHA" ] || SRC=$BK/$1.kzb
        if [ -n "$ALSO" ] && [ "$(sha "$SRC")" != "$OSHA" ]; then SRC=$BK/$1.$OSHA.bak; fi
    fi
    [ "$(sha "$SRC")" = "$WANT" ]
}

# In backup mode, list all checksums first: on another car or firmware they show what it has.
if [ "$MODE" = backup ]; then
    for c in $CARS; do
        car $c
        for n in $NAMES; do
            case $n in *_$c) ;; *) continue ;; esac
            if [ -f "$TDIR/$n.kzb" ]; then say "$n sha256 $(sha "$TDIR/$n.kzb")"; else say "$n not found in $TDIR"; fi
        done
    done
    car $CAR
fi

# 1. Check every file on the unit and on the card before touching anything.
# A file that is neither Audi's nor from this card belongs to another mod (one for the parking camera changes OPS, for example): it
# is left out of NAMES, so nothing below reads, saves or writes it. Only without CARMENU, the 3D car itself, is there no look.
LEFT=; STAYS=
check_all() {
    keep=; LEFT=; STAYS=
    for n in $NAMES; do
        info $n
        [ -f "$TDIR/$n.kzb" ] || fail "$TDIR/$n.kzb not found (wrong firmware?)"
        now=$(sha "$TDIR/$n.kzb")
        case " $OSHA $MSHA $OLD " in
            *" ${now:-none} "*) ;;
            *)  stat "$n unknown"
                [ -n "$now" ] || fail "$n on this unit could not be read (no checksum)"
                say "$n here has the sha256"; say "$now"        # on lines of their own: the MMI's screen cuts long ones
                case $n in CARMENU_*) fail "$n on this unit is not the file this package was made for" ;; esac
                say "$n: left as it is, another mod has changed it"
                LEFT="$LEFT $n"; continue ;;
        esac
        if [ "$now" = "$OSHA" ]; then say "$n: original"; stat "$n original"; else say "$n: modified"; stat "$n modified"; fi
        # a look drawn into the other firmware's file must not come onto this unit
        if [ "$MODE" = install ] && [ -n "$ALSO" ] && [ -n "$MSHA" ] && [ "$FROM" != "$OSHA" ]; then
            say "$n: left as it is, this look was made from the file of another firmware"
            STAYS="$STAYS $n"; continue
        fi
        keep="$keep $n"
        case $MODE in backup|wifi) continue ;; esac
        [ "$MODE" = install ] && [ -z "$MSHA" ] && fail "this package has no look for the $LABEL: make one with the customizer"
        source_for $n && continue
        # Audi's is in its place, and the card only has the other firmware's: nothing to put back here
        [ "$MODE" = restore ] && [ -n "$ALSO" ] && [ "$now" = "$OSHA" ] && { keep=${keep% $n}; continue; }
        fail "$SRC on the card is damaged or missing (copy the package again)"
    done
    NAMES=$keep
}

# 2. Save the unit's own originals to the card once (kept, never overwritten while good).
save_originals() {
    for n in $NAMES $STAYS; do
        info $n
        saved=$BK/$n.kzb
        source=$TDIR/$n.kzb
        if [ -n "$OTHER" ]; then
            # A shared card must also serve the correct original to the phone when both cars already have a look.
            current=$(sha "$saved")
            [ "$current" = "$OSHA" ] && continue
            [ "$(sha "$source")" = "$OSHA" ] || source=$BK/$n.$OSHA.bak
            [ "$(sha "$source")" = "$OSHA" ] || continue
            if [ "$current" = "$OTHER" ]; then
                mv -f "$saved" "$BK/$n.$OTHER.bak" || fail "cannot write to $BK"
            fi
        else
            [ "$(sha "$source")" = "$OSHA" ] || continue
            [ "$(sha "$saved")" = "$OSHA" ] && continue
        fi
        mkdir -p "$BK" || fail "cannot create $BK"
        cp "$source" "$saved"; flush
        [ "$(sha "$saved")" = "$OSHA" ] || fail "backup of $n to $BK did not verify"
        say "original saved: $BK/$n.kzb"
    done
}

# backup mode, one car (run in a subshell, so that a problem with one car does not stop the other)
backup_car() {
    check_all
    save_originals
    missing=
    for n in $NAMES; do
        info $n
        [ "$(sha "$BK/$n.kzb")" = "$OSHA" ] || missing="$missing $n"
    done
    # for the customizer on a computer: these files are not missing, they are another mod's
    if [ -n "$LEFT" ]; then mkdir -p "$BK" 2>/dev/null; for n in $LEFT; do ( echo "$n" >> "$BK/left_out.txt" ) 2>/dev/null; done; fi
    if [ -n "$missing" ]; then
        say "FAILED: no original on the unit or the card for:$missing (the unit has a modified file)."
        say "Nothing on the unit was changed."
        exit 1
    fi
}

# the menu background: is this checksum one that this card installed?
menu_ours() { [ -n "$1" ] && [ -f "$INSTALLED" ] && grep "^MENU $1\$" "$INSTALLED" >/dev/null 2>&1; }
# Audi's is saved to the card once; non-zero if there is one to save and it did not work
menu_save() {
    [ -f "$MENUPIC" ] && [ "$(sha "$MENUPIC")" = "$MENUO" ] || return 0
    [ "$(sha "$BK/menu_background.png")" = "$MENUO" ] && return 0
    mkdir -p "$BK" 2>/dev/null; cp "$MENUPIC" "$BK/menu_background.png" 2>/dev/null; flush
    [ "$(sha "$BK/menu_background.png")" = "$MENUO" ] || { rm -f "$BK/menu_background.png" 2>/dev/null; return 1; }
    say "menu background saved: $BK/menu_background.png"
}

# A unit holds the cars of its own firmware family: the A3's (MU1326) has the A3's files, and the A4's files in another version;
# the A4's (MU1329) has no A3 files. Only the unit's own family is looked at, so nothing is checked that cannot be the car.
FAMILY="AU492 AU491 AU496 AU493 AU494 AU495 AU276 AU426 AU736"; FIRST="AU492 AU491"
for c in AU370 AU371 AU373 AU375; do
    [ -f "$TDIR/CARMENU_$c.kzb" ] && { FAMILY="AU370 AU371 AU373 AU375"; FIRST=$FAMILY; break; }
done
# The Wi-Fi card starts often: it only looks at the first cars of the family and at cars that it has installed something for.
# The phone reads another car's originals straight from the unit, and they are saved before anything is written.
START=$FAMILY
if [ "$MODE" = wifi ]; then
    START=$FIRST
    [ -f "$INSTALLED" ] && for c in $FAMILY; do
        case " $START " in *" $c "*) continue ;; esac
        if grep "_$c " "$INSTALLED" >/dev/null 2>&1; then START="$START $c"; fi
    done
fi
if [ "$MODE" = backup ] || [ "$MODE" = wifi ] && [ -z "$GO" ]; then
    rm -f "$BK/left_out.txt" 2>/dev/null
    good=; bad=; other=
    for c in $CARS; do [ -f "$TDIR/CARMENU_$c.kzb" ] && other=1; done
    for c in $START; do
        car $c
        there=
        for n in $NAMES; do case $n in $DONOR) ;; *_$c) [ -f "$TDIR/$n.kzb" ] && there=1 ;; esac; done
        [ -n "$there" ] || continue
        if ( backup_car ); then good="$good${good:+, }$LABEL"; else bad="$bad${bad:+, }$LABEL"; fi
    done
    [ -n "$good$bad$other" ] || fail "no car files in $TDIR (wrong firmware?)"
    [ "$MODE" = backup ] && [ -z "$good" ] && exit 1
    [ -n "$bad" ] && [ -z "$good" ] && exit 1
    if [ "$(sha "$BK/$DONOR.kzb")" != "$DSHA" ] && [ "$(sha "$TDIR/$DONOR.kzb")" = "$DSHA" ]; then
        cp "$TDIR/$DONOR.kzb" "$BK/$DONOR.kzb" 2>/dev/null; flush
        if [ "$(sha "$BK/$DONOR.kzb")" = "$DSHA" ]; then
            say "A5 wheels saved: $BK/$DONOR.kzb"
        else
            rm -f "$BK/$DONOR.kzb" 2>/dev/null
            say "note: $DONOR.kzb could not be copied (only needed for the A5 wheels)"
        fi
    fi
    for b in $BOOTS; do
        n=${b%%:*}; h=${b#*:}
        [ "$(sha "$BK/$n.canim")" != "$h" ] && [ "$(sha "$BOOTDIR/$n.canim")" = "$h" ] || continue
        cp "$BOOTDIR/$n.canim" "$BK/$n.canim" 2>/dev/null; flush
        if [ "$(sha "$BK/$n.canim")" = "$h" ]; then
            say "boot animation saved: $BK/$n.canim"
        else
            rm -f "$BK/$n.canim" 2>/dev/null
            say "note: $n.canim could not be copied (only needed for the boot animation)"
        fi
    done
    menu_save || say "note: the menu background could not be copied (only needed for the own menus)"
    if [ "$MODE" = backup ]; then
        if [ -n "$bad" ]; then
            say "FAILED for the $bad (see above). The original files of the $good are in $BK (nothing on the unit was changed)."
            exit 1
        fi
        say "DONE: the original files of the $good are in $BK (nothing on the unit was changed)."
        exit 0
    fi
fi

# MODE wifi: the phone gets the customizer and the originals from the card, and sends back a look (or asks for the
# originals). Then this script goes on as for install or restore, with all the checks below.
if [ "$MODE" = wifi ]; then
    [ -f "$PKG/server.py" ] && [ -f "$PKG/web/index.html" ] || fail "this is not the Wi-Fi card (mod/a4carmenu/web is missing)"
    L=$CARD/a4carmenu_look
    if [ -z "$GO" ]; then       # else the look is there already, and the card has just got its new version
    addr() { ${A4_IFCONFIG:-ifconfig} "$1" 2>/dev/null | while read -r a b rest; do [ "$a" = inet ] && { echo "$b"; break; }; done; }
    IP=$(addr uap0)
    [ -n "$IP" ] || fail "the MMI's Wi-Fi hotspot is off: switch it on, connect the phone and run this again"
    mkdir -p "$L" && rm -f "$L"/* && can_write "$L" || fail "the card cannot be written"
    # leaving the engineering menu does not end this script: one that still runs sees another number here and makes room
    echo $$ > "$L/server.on"
    b=none
    if [ -f "$BOOTPLAY" ]; then
        b=$(sha "$BOOTPLAY")
        if [ -f "$INSTALLED" ] && grep "^BOOT $b\$" "$INSTALLED" >/dev/null 2>&1; then b=modified; else b=original; fi
    fi
    stat "BOOT $b"
    if [ -f "$MENUPIC" ]; then
        b=$(sha "$MENUPIC")
        if [ "$b" = "$MENUO" ]; then b=original; elif menu_ours "$b"; then b=modified; else b=unknown; fi
        stat "MENU $b"
    fi
    cp "$STAT" "$L/status.txt" 2>/dev/null; rm -f "$STAT"
    lamps_out       # for the Tools page, without installing anything
    # screenshots for the Tools page, beside the server; it ends when shots.on is gone
    if [ -f "$PKG/web/shots.sh" ]; then
        echo $$ > "$L/shots.on"
        /bin/sh "$PKG/web/shots.sh" "$CARD" "$L" $$ < /dev/null > /dev/null 2>&1 &
    fi
    # port 49152: the one that Audi's firewall lets in from the hotspot
    "$mp" "$PKG/server.py" "$IP" "${A4_PORT:-49152}" "${A4_SECS:-1800}" "$PKG/web" "$BK" "$L" "$TDIR" "$BOOTDIR" 2>&1 | while IFS= read -r l; do say "$l"; done
    n=; [ -f "$L/server.on" ] && read -r n < "$L/server.on"
    [ "$n" = $$ ] || { say "The script was started again: this one ends."; exit 0; }      # what is in $L now belongs to the new one
    rm -f "$L/shots.on" "$L/server.on"
    fi
    MODE=; new=
    [ -f "$L/order.txt" ] && while read -r k a b; do
        case $k in CAR) new=$a ;; DO) [ "$b" = end ] && MODE=$a ;; BSHA) BSHA=$b ;; MENUSHA) MENUSHA=$b ;; OWNSHA) OWNSHA=$b ;; esac
    done < "$L/order.txt"
    case $MODE in
        install) LOOK=$L
            # the phone has sent a newer version of this card along: first that, then this look with the new script. Whether it works or not, it goes on
            # from the start of the file, for the same reason as below
            if [ -f "$L/update.txt" ]; then cp "$PKG/update.sh" "$L/update.sh"; say "--- update of the card"; /bin/sh "$L/update.sh" "$CARD" "$mp" || say "The look is installed with the version that is there."; rm -f "$L/update.txt"; flush; A4_GO=1; export A4_GO; exec /bin/sh "$D/custom.sh"; fi ;;
        restore) ;;
        update)     # a new version of this script: a copy of update.sh changes it, then it starts again
            cp "$PKG/update.sh" "$L/update.sh" 2>/dev/null || fail "the card cannot be written"
            # one line: the shell must not read on in this file once it has been replaced
            say "--- update of the card"; if /bin/sh "$L/update.sh" "$CARD" "$mp"; then flush; exec /bin/sh "$D/custom.sh"; else exit 1; fi ;;
        reboot) flush; restart_mmi; exit 0 ;;
        *) say "Nothing was sent. Nothing on the MMI was changed."; exit 0 ;;
    esac
    case " $CARS " in *" ${new:-none} "*) ;; *) fail "unknown car in the order" ;; esac
    CAR=$new; car "$CAR"
    say "--- $MODE: $LABEL. Do not switch off."
fi

check_all
save_originals

# 3. Write them one by one.
# put FILE SHA: (into $TARGET) write FILE to a temporary name next to the target, check it, then swap it in.
# Returns non-zero (with a message in ERR) if anything fails; the target is only touched by the final mv.
put() {
    TMP=$TARGET.a4new
    rm -f "$TMP"
    cp -p "$TARGET" "$TMP" || { rm -f "$TMP"; ERR="cannot write next to $TARGET"; return 1; }   # keeps owner and mode
    tmode=$(set -- $(ls -l "$TARGET"); echo "$1")
    chmod u+w "$TMP" 2>/dev/null
    cat "$1" > "$TMP" || { rm -f "$TMP"; ERR="copy to $TMP failed"; return 1; }
    flush
    case $tmode in ??w*) ;; *) chmod u-w "$TMP" 2>/dev/null ;; esac
    [ "$(sha "$TMP")" = "$2" ] || { rm -f "$TMP"; ERR="written file did not verify"; return 1; }
    mv -f "$TMP" "$TARGET" || { rm -f "$TMP"; ERR="could not replace $TARGET"; return 1; }
    flush
    [ "$(sha "$TARGET")" = "$2" ] || { ERR="$TARGET did not verify after the swap"; return 2; }
    return 0
}

noted() { grep "^$n $WANT\$" "$INSTALLED" >/dev/null 2>&1; }

mount -uw /mnt/app 2>/dev/null || true
for n in $NAMES; do
    info $n
    source_for $n || { say "FAILED: $SRC can no longer be read. $n and the files after it were not changed."; exit 1; }
    TARGET=$TDIR/$n.kzb
    # Already right: skip.  (A restore over an original still writes: that is the test run.)
    [ "$MODE" = install ] && [ "$(sha "$TARGET")" = "$WANT" ] && { say "$n: already up to date"; continue; }
    if [ "$MODE" = install ] && ! noted; then       # before the write: a file that is not on this list would be refused by the next look
        mkdir -p "$BK" 2>/dev/null; ( [ -z "$ALSO" ] || echo "FROM:$WANT $OSHA"; echo "$n $WANT" ) >> "$INSTALLED" 2>/dev/null
        noted || { say "FAILED: the card cannot be written (locked or full?). $n and the files after it were not changed."; exit 1; }
    fi
    put "$SRC" "$WANT"
    case $? in
        0) say "$n: written and checked" ;;
        1)  say "FAILED: $ERR. $n and the files after it were not changed."
            say "The MMI can be used like this. Run the script again, or use MODE restore."
            exit 1 ;;
        *)  # the swap happened but the result is wrong: put the original back straight away
            say "$ERR: putting the original back"
            RS=$PKG/$n.orig.kzb
            [ "$(sha "$RS")" = "$OSHA" ] || RS=$BK/$n.kzb
            if put "$RS" "$OSHA"; then
                say "FAILED: $n did not verify; its original is back in place."
            else
                say "FAILED: $n did not verify and putting the original back failed too ($ERR)."
                say "Do not restart the MMI: run the script again with MODE restore, or use the rescue card."
            fi
            exit 1 ;;
    esac
done

# 4. The boot animation, only if this package has one or this card installed one. A problem here never touches
# the five files above. INSTALLED has "BOOT SHA256" for ours and "BOOT_BEFORE SHA256" (or none) for what was there.
boot_ours() { [ -f "$INSTALLED" ] && grep "^BOOT $1\$" "$INSTALLED" >/dev/null 2>&1; }
boot_saved() { echo "$BK/boot_before_${1%"${1#????????}"}.canim"; }
# boot_write FILE SHA
boot_write() {
    TARGET=$BOOTPLAY
    [ -f "$TARGET" ] || ( : > "$TARGET" ) 2>/dev/null || { ERR="cannot write $TARGET"; return 1; }
    put "$1" "$2"
}
boot_back() {       # what was there before ours
    was=
    while read -r iname isha; do [ "$iname" = BOOT_BEFORE ] && was=$isha; done < "$INSTALLED"
    case $was in
        '') ERR="no record of the one before"; return 1 ;;
        none) rm -f "$BOOTPLAY"; return $? ;;
    esac
    f=$(boot_saved "$was")
    [ "$(sha "$f")" = "$was" ] || { ERR="$f is damaged or missing"; return 1; }
    boot_write "$f" "$was"
}
boot_install() {
    [ "$(sha "${LOOK:-$PKG}/boot.canim")" = "$BSHA" ] || { ERR="boot.canim on the card is damaged or missing"; return 1; }
    [ -d "${BOOTPLAY%/*}" ] || { ERR="${BOOTPLAY%/*} not found"; return 1; }
    now=none
    if [ -f "$BOOTPLAY" ]; then
        now=$(sha "$BOOTPLAY")
        [ -n "$now" ] || { ERR="the present one cannot be read"; return 1; }
    fi
    [ "$now" = "$BSHA" ] && return 0
    mkdir -p "$BK" 2>/dev/null
    if ! boot_ours "$now"; then
        if [ "$now" != none ]; then
            f=$(boot_saved "$now")
            [ "$(sha "$f")" = "$now" ] || { cp "$BOOTPLAY" "$f" 2>/dev/null; flush; }
            [ "$(sha "$f")" = "$now" ] || { ERR="the present one could not be saved to the card"; return 1; }
        fi
        ( echo "BOOT_BEFORE $now" >> "$INSTALLED" ) 2>/dev/null || { ERR="the card cannot be written"; return 1; }
    fi
    ( echo "BOOT $BSHA" >> "$INSTALLED" ) 2>/dev/null || { ERR="the card cannot be written"; return 1; }
    boot_write "${LOOK:-$PKG}/boot.canim" "$BSHA" && return 0
    e=$ERR
    [ "$now" != none ] && [ "$(sha "$BOOTPLAY")" = "$now" ] || boot_back
    ERR=$e
    return 1
}
if [ "$MODE" = install ] && [ -n "$BSHA" ]; then
    mount -uw /mnt/persist 2>/dev/null || true
    if boot_install; then say "boot animation: written and checked"; else say "boot animation: not changed ($ERR)"; fi
elif [ "$MODE" = restore ] && [ -f "$BOOTPLAY" ] && boot_ours "$(sha "$BOOTPLAY")"; then
    mount -uw /mnt/persist 2>/dev/null || true
    if boot_back; then say "boot animation: the one from before is back"; else say "boot animation: not changed ($ERR)"; fi
fi

# The menu background: ours if this package has one, otherwise Audi's again if one of ours is there. One that is neither Audi's
# nor ours stays. A problem here never touches the files above.
menu_change() {     # menu_change SHA: that one (ours or Audi's) becomes the background
    [ -f "$MENUPIC" ] || { ERR="$MENUPIC not found"; return 1; }
    now=$(sha "$MENUPIC")
    [ "$now" = "$1" ] && return 0
    [ "$now" = "$MENUO" ] || menu_ours "$now" || { ERR="the present one is neither Audi's nor from this card"; return 1; }
    menu_save
    f=$PKG/menu_background.orig.png
    [ "$(sha "$f")" = "$MENUO" ] || f=$BK/menu_background.png
    [ "$(sha "$f")" = "$MENUO" ] || { ERR="Audi's is not on the card"; return 1; }
    new=$f
    if [ "$1" != "$MENUO" ]; then
        new=${LOOK:-$PKG}/menu_background.mod.png
        [ "$(sha "$new")" = "$1" ] || { ERR="menu_background.mod.png on the card is damaged or missing"; return 1; }
        mkdir -p "$BK" 2>/dev/null
        ( echo "MENU $1" >> "$INSTALLED" ) 2>/dev/null || { ERR="the card cannot be written"; return 1; }
    fi
    TARGET=$MENUPIC
    put "$new" "$1" && return 0
    e=$ERR
    [ "$(sha "$MENUPIC")" = "$now" ] || put "$f" "$MENUO" || e="$e; Audi's could not be put back: use MODE restore or the rescue card"
    ERR=$e
    return 1
}
if [ "$MODE" = install ] && [ -n "$MENUSHA" ]; then
    if menu_change "$MENUSHA"; then say "menu background: written and checked"; else say "menu background: not changed ($ERR)"; fi
elif [ -f "$MENUPIC" ] && menu_ours "$(sha "$MENUPIC")"; then
    if menu_change "$MENUO"; then say "menu background: Audi's is back"; else say "menu background: not changed ($ERR)"; fi
fi

# The own menus: in place if this package has them, otherwise gone. Last, and a problem here never touches the files above. The jar
# goes first and comes last: whatever breaks off in between leaves Audi's menus.
OWNJAR=$LSD/jars/own_menus.jar; OWNPICS=$LSD/own_menus
own_off() {
    rm -f "$OWNJAR" "$OWNJAR.new" 2>/dev/null
    [ ! -f "$OWNJAR" ] || { ERR="$OWNJAR could not be deleted: run the script again, or use the rescue card"; return 1; }
    [ -d "$OWNPICS" ] || return 0
    rm -f "$OWNPICS"/*.png "$OWNPICS"/*.ttf "$OWNPICS"/*.txt "$OWNPICS/own_menus.jar" 2>/dev/null; rmdir "$OWNPICS" 2>/dev/null; return 0
}
own_on() {
    [ -d "$LSD/jars" ] || { ERR="$LSD/jars not found"; return 1; }
    pack=${LOOK:-$PKG}/own_menus.pack
    [ "$(sha "$pack")" = "$OWNSHA" ] || { ERR="own_menus.pack on the card is damaged or missing"; return 1; }
    say "own menus: looking at the MMI's program, this takes a moment"
    fw="$FWS" fwn="MHI2Q_ER_AUG22_P5092 MU1329"
    case $CAR in
        AU37?) fw=$FWA3 fwn="MHI2_ER_AU37x_P5089 MU1326, MHI2_ER_AU37x_P4203 MU1168 or MHI2_US_AU37X_K5512 MU1484" ;;
    esac
    for f in $fw; do
        digest=$(sha "${f%%:*}")
        # Keep the older program paired with its own start script. Hash the large JXE only once.
        if [ "$fw" = "$FWA3" ] && [ "${f%%:*}" = "${A4_JXE:-/ifs/lsd.jxe}" ] && [ "$digest" = "$P4203_JXE" ]; then
            [ "$(sha "$LSD/lsd.sh")" = "$P4203_START" ] || { own_off; ERR="lsd.sh is not the one of MU1168"; return 1; }
            break
        fi
        case "|${f#*:}|" in *"|$digest|"*) ;; *) own_off; ERR="${f%%:*} is not the one of $fwn, they are only for that firmware"; return 1 ;; esac
    done
    own_off || return 1
    mkdir -p "$OWNPICS" 2>/dev/null
    case $("$mp" "$PKG/sha256.py" unpack "$pack" "$OWNPICS" 2>/dev/null) in "ok "*) ;; *) own_off; ERR="the pictures did not verify (no space?)"; return 1 ;; esac
    [ -f "$PKG/LIGHTS" ] && : > "$OWNPICS/record.txt"       # for a look at what the car says about its lamps
    chmod 755 "$OWNPICS" 2>/dev/null; chmod 644 "$OWNPICS"/* 2>/dev/null; flush
    want=$(sha "$OWNPICS/own_menus.jar")
    cat "$OWNPICS/own_menus.jar" > "$OWNJAR.new" 2>/dev/null; chmod 644 "$OWNJAR.new" 2>/dev/null; flush
    [ -n "$want" ] && [ "$(sha "$OWNJAR.new")" = "$want" ] || { own_off; ERR="own_menus.jar did not verify (no space?)"; return 1; }
    rm -f "$OWNPICS/own_menus.jar" "$OWNKEEP/own_theme.txt.new" 2>/dev/null
    # the design chosen in the MMI stays; only the count of starts that broke off begins again
    t=
    [ -f "$OWNKEEP/own_theme.txt" ] && while read -r a; do case $a in theme=[0-9]|theme=1[0-2]) t=$a ;; esac; done < "$OWNKEEP/own_theme.txt"
    if [ -n "$t" ]; then { echo "$t"; echo starts=0; } > "$OWNKEEP/own_theme.txt.new" 2>/dev/null && mv -f "$OWNKEEP/own_theme.txt.new" "$OWNKEEP/own_theme.txt" 2>/dev/null
    else rm -f "$OWNKEEP/own_theme.txt" 2>/dev/null; fi
    mv -f "$OWNJAR.new" "$OWNJAR" 2>/dev/null; flush
    [ "$(sha "$OWNJAR")" = "$want" ] || { own_off; flush; ERR="own_menus.jar did not verify in its place"; return 1; }
}
lamps_out
OWN=
if [ "$MODE" = install ] && [ -n "$OWNSHA" ]; then
    [ -n "${A4_LSD:-}" ] || mount -uw /mnt/persist 2>/dev/null
    if own_on; then OWN=1; say "own menus: written and checked"; else say "own menus: not installed, the menus are Audi's ($ERR)"; fi
elif [ -f "$OWNJAR" ] || [ -d "$OWNPICS" ]; then
    [ -n "${A4_LSD:-}" ] || mount -uw /mnt/persist 2>/dev/null
    if own_off; then rm -f "$OWNKEEP/own_theme.txt" "$OWNKEEP/own_theme.txt.new" 2>/dev/null; say "own menus: gone, the menus are Audi's again"; else say "own menus: NOT removed ($ERR)"; fi
fi

# 5. Give the unit time to write everything to its flash memory, then restart it. Only here, after success: after FAILED the MMI must not restart.
SAVE=${A4_WAIT:-20}
say "Saving: please wait $SAVE seconds, do not restart yet."
flush; sleep "$SAVE"; flush
if [ "$MODE" = install ]; then
    say "DONE: modified $LABEL installed on all screens."
else
    say "DONE: original $LABEL in place on all screens."
fi
case $OWN$CAR in
    1*) say "Own menus: choose one in MENU, MMI settings, Design." ;;
esac
[ -z "$LEFT" ] || say "Left as they are (another mod's):$LEFT"
[ -z "$STAYS" ] || say "Left as they are (the look was made from another firmware's files):$STAYS"
restart_mmi " to see it"
exit 0
