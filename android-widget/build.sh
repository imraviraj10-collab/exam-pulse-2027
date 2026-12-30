#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
OUT_APK="$REPO_DIR/downloads/RankForgeWidget.apk"

ANDROID_SDK="${ANDROID_HOME:-/opt/android-sdk}"
BUILD_TOOLS="$ANDROID_SDK/build-tools/35.0.0"
PLATFORM="$ANDROID_SDK/platforms/android-35/android.jar"

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

echo "[1/6] Compiling resources with aapt2..."
"$BUILD_TOOLS/aapt2" compile --dir "$SCRIPT_DIR/res" -o "$WORK/res.zip"

echo "[2/6] Linking APK resources & generating R.java..."
"$BUILD_TOOLS/aapt2" link \
  -I "$PLATFORM" \
  --manifest "$SCRIPT_DIR/AndroidManifest.xml" \
  --java "$WORK/gen" \
  -o "$WORK/unaligned.apk" \
  "$WORK/res.zip"

echo "[3/6] Compiling Java sources..."
mkdir -p "$WORK/classes"
javac --release 11 \
  -cp "$PLATFORM" \
  -d "$WORK/classes" \
  "$WORK/gen/in/rankforge/widget2027/R.java" \
  "$SCRIPT_DIR"/src/in/rankforge/widget2027/*.java

echo "[4/6] Converting bytecode to classes.dex with d8..."
"$BUILD_TOOLS/d8" \
  --lib "$PLATFORM" \
  --min-api 26 \
  --output "$WORK" \
  $(find "$WORK/classes" -name '*.class')

(cd "$WORK" && zip -u unaligned.apk classes.dex)

echo "[5/6] Aligning APK with zipalign..."
"$BUILD_TOOLS/zipalign" -f 4 "$WORK/unaligned.apk" "$WORK/aligned.apk"

echo "[6/6] Signing APK with apksigner..."
KEYSTORE="$HOME/.android/rankforge-widget.jks"
if [[ ! -f "$KEYSTORE" ]]; then
  mkdir -p "$HOME/.android"
  keytool -genkeypair -v \
    -keystore "$KEYSTORE" \
    -storepass rankforge2027 \
    -keypass rankforge2027 \
    -alias rankforge \
    -keyalg RSA \
    -keysize 2048 \
    -validity 10000 \
    -dname "CN=RankForge 2027, OU=Widgets, O=RankForge, L=India, C=IN" >/dev/null 2>&1
fi

mkdir -p "$REPO_DIR/downloads"
"$BUILD_TOOLS/apksigner" sign \
  --ks "$KEYSTORE" \
  --ks-pass pass:rankforge2027 \
  --key-pass pass:rankforge2027 \
  --ks-key-alias rankforge \
  --out "$OUT_APK" \
  "$WORK/aligned.apk"

"$BUILD_TOOLS/apksigner" verify --verbose "$OUT_APK" | head -n 6
ls -lh "$OUT_APK"
echo "Done: $OUT_APK"
