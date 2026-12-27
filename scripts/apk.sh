#!/usr/bin/env bash
# Builds the Android app: out/the-magpie-room.apk. See android/README.md.
set -euo pipefail
cd "$(dirname "$0")/.."
CODE=${CODE:-2} NAME=$(node -p "require('./package.json').version") JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
: "${KEYSTORE:?the file with the signing key}" "${KEYPASS:?its password}"; export KEYPASS
W=$(mktemp -d); trap 'rm -rf "$W"' EXIT; mkdir -p "$W"/{classes,assets/game,res/mipmap-xxxhdpi} out
npx vite build --base=./ --outDir "$W/assets/game" --emptyOutDir
rm -f "$W"/assets/game/assets/*.woff; cp -r LICENSE MUSIC.md licenses "$W/assets/game/"
cp android/app.js "$W/assets/game/app.js"; sed -i 's#<head>#<head>\n<script src="./app.js"></script>#' "$W/assets/game/index.html"
cp -r android/res/. "$W/res/"; cp public/icon-192.png "$W/res/mipmap-xxxhdpi/icon.png"; cp public/icon-512.png "$W/res/mipmap-xxxhdpi/picture.png"
javac -nowarn --release 8 -cp "$JAR" -d "$W/classes" $(find android/java -name '*.java') $(find "${STUBS:-android/stubs}" -name '*.java' 2>/dev/null)
rm -rf "$W/classes/android"; dalvik-exchange --dex --min-sdk-version=24 --output="$W/classes.dex" "$W/classes"
aapt package -f -M android/AndroidManifest.xml -S "$W/res" -A "$W/assets" -I "$JAR" --min-sdk-version 24 --target-sdk-version 34 --version-code "$CODE" --version-name "$NAME" -0 arsc -0 mp3 -0 woff2 -F "$W/a.apk"
(cd "$W" && aapt add a.apk classes.dex >/dev/null); zipalign -f -p 4 "$W/a.apk" "$W/b.apk"
apksigner sign --ks "$KEYSTORE" --ks-pass env:KEYPASS --out out/the-magpie-room.apk "$W/b.apk"; apksigner verify --verbose out/the-magpie-room.apk | head -5; ls -l out/the-magpie-room.apk
