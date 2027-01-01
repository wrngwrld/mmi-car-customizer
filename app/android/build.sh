#!/bin/sh
# The Android app, with nothing but Android's SDK and a JDK: app/build/MMI-App-VERSION.apk
# Signed with the key in KEYSTORE (its password in KEYSTORE.pass), which has to stay the same: Android only takes an update with the same key.   usage: app/android/build.sh
set -eu
cd "$(dirname "$0")"; V=1.11 N=13
SDK=${ANDROID_HOME:-$HOME/Library/Android/sdk}; B=$SDK/build-tools/36.0.0; A=$SDK/platforms/android-36/android.jar; K=${KEYSTORE:-$HOME/.android/mmi-obd.keystore}
export JAVA_HOME="${JAVA_HOME:-/Applications/Android Studio.app/Contents/jbr/Contents/Home}"; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; mkdir -p "$T/assets" "$T/gen" "$T/classes" "$T/dex" ../build
# the customizer's page comes along, and which version it is: Web.java compares it with the ones on GitHub. WEB_VERSION=... says it instead
cp -R ../../web "$T/assets/web"; cp -R ../Shared "$T/assets/shared"; find "$T/assets" -name '.*' -type f -delete; printf '%s\n' "${WEB_VERSION:-$(git describe --tags --match 'v*' 2>/dev/null || true)}" > "$T/assets/web-version.txt"
"$B/aapt2" compile --dir res -o "$T/res.zip"
"$B/aapt2" link ${DEBUG:+--debug-mode} -A "$T/assets" -o "$T/app.apk" -I "$A" --manifest AndroidManifest.xml --java "$T/gen" --min-sdk-version 26 --target-sdk-version 35 --version-code $N --version-name $V "$T/res.zip"
find src "$T/gen" -name '*.java' > "$T/list"; "$JAVA_HOME/bin/javac" -Xlint:all,-serial,-classfile,-options,-deprecation -Werror --release 11 -encoding UTF-8 -cp "$A" -d "$T/classes" @"$T/list"
"$B/d8" --release --min-api 26 --lib "$A" --output "$T/dex" $(find "$T/classes" -name '*.class')
(cd "$T/dex" && zip -q "$T/app.apk" classes.dex); "$B/zipalign" -f -P 16 4 "$T/app.apk" "$T/aligned.apk"
"$B/apksigner" sign --ks "$K" --ks-pass "file:$K.pass" --out "../build/MMI-App-$V.apk" "$T/aligned.apk"; rm -f "../build/MMI-App-$V.apk.idsig"
"$B/apksigner" verify "../build/MMI-App-$V.apk"; ls -l "../build/MMI-App-$V.apk"
