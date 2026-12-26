#!/usr/bin/env bash
# Builds the Android app: android/ainos.apk. Uses open-source tools kept in
# ~/.cache/ainos-android (aapt2, r8, apksig, ecj, android.jar); fetches them the first time.
# The signing key is in ~/.config/ainos-android, never in the repository. Keep a copy:
# without it a new version cannot be installed over the old one, and the words in it are lost.
set -euo pipefail
cd "$(dirname "$0")"
T=${AINOS_ANDROID:-$HOME/.cache/ainos-android}
K=${AINOS_ANDROID_KEY:-$HOME/.config/ainos-android}
GOOGLE=https://dl.google.com/dl/android/maven2/com/android
MAVEN=https://repo1.maven.org/maven2
mkdir -p "$T"
fetch() { [ -s "$T/$1" ] || { curl -sSfL -o "$T/$1.part" "$2" && mv "$T/$1.part" "$T/$1"; }; }
fetch aapt2.jar $GOOGLE/tools/build/aapt2/9.5.3-16666295/aapt2-9.5.3-16666295-linux.jar
fetch r8.jar $GOOGLE/tools/r8/9.6.3/r8-9.6.3.jar
fetch apksig.jar $GOOGLE/tools/build/apksig/9.5.3/apksig-9.5.3.jar
fetch ecj.jar $MAVEN/org/eclipse/jdt/ecj/3.47.0/ecj-3.47.0.jar
fetch android.jar $MAVEN/org/robolectric/android-all/15-robolectric-14663667-2/android-all-15-robolectric-14663667-2.jar
[ -x "$T/aapt2" ] || { unzip -oq "$T/aapt2.jar" aapt2 -d "$T" && chmod +x "$T/aapt2"; }
OUT=$(mktemp -d); trap 'rm -rf "$OUT"' EXIT
JDK=$(dirname "$(dirname "$(readlink -f "$(command -v java)")")")
# android.jar has a few of java.*'s classes, which hides Java's own: leave those out.
[ -f "$T/android-only.jar" ] || python3 -I - "$T" <<'PY'
import sys, zipfile
src, out = zipfile.ZipFile(sys.argv[1] + "/android.jar"), zipfile.ZipFile(sys.argv[1] + "/android-only.jar", "w")
for i in src.infolist():
    if i.filename.endswith(".class") and not i.filename.startswith(("java/", "javax/", "sun/", "jdk/", "org/w3c/", "org/xml/")):
        out.writestr(i.filename, src.read(i))
out.close()
PY
mkdir -p "$OUT/classes" "$OUT/sign" "$OUT/dex" "$OUT/assets"
(cd .. && node scripts/build-app.mjs "$OUT/assets")
"$T/aapt2" compile --dir res -o "$OUT/res.zip"
"$T/aapt2" link -o "$OUT/app.apk" -I "$T/android.jar" --manifest AndroidManifest.xml -A "$OUT/assets" --java "$OUT/gen" "$OUT/res.zip"
java -jar "$T/ecj.jar" -source 17 -target 17 -nowarn -proc:none -cp "$T/android-only.jar" -d "$OUT/classes" java "$OUT/gen"
java -cp "$T/r8.jar" com.android.tools.r8.D8 --release --min-api 26 --lib "$T/android-only.jar" --lib "$JDK" --output "$OUT/dex" $(find "$OUT/classes" -name '*.class')
(cd "$OUT/dex" && zip -q ../app.apk classes.dex)
if [ ! -f "$K/key.p12" ]; then
  mkdir -p "$K" && chmod 700 "$K"
  (umask 077; head -c 24 /dev/urandom | base64 | tr -d '/+=' > "$K/password")
  keytool -genkeypair -keystore "$K/key.p12" -storetype PKCS12 -storepass:file "$K/password" -alias ainos \
    -keyalg RSA -keysize 3072 -validity 20000 -dname "CN=WordRaven" 2>/dev/null
  chmod 600 "$K/key.p12"
fi
java -jar "$T/ecj.jar" -17 -nowarn -proc:none -cp "$T/apksig.jar" -d "$OUT/sign" Sign.java
java -cp "$T/apksig.jar:$OUT/sign" Sign "$OUT/app.apk" ainos.apk "$K/key.p12" "$K/password" ainos
ls -l ainos.apk
# On Windows (WSL), also put it in the Downloads folder, named by its version.
if command -v wslpath >/dev/null && command -v cmd.exe >/dev/null; then
  D=$(wslpath -u "$(cd /mnt/c && cmd.exe /c 'echo %USERPROFILE%' 2>/dev/null | tr -d '\r')" 2>/dev/null)/Downloads || D=
  V=$(sed -n 's/.*android:versionName="\([^"]*\)".*/\1/p' AndroidManifest.xml)
  if [ -d "$D" ] && cp ainos.apk "$D/wordraven-$V.apk"; then echo "Copied to Downloads: wordraven-$V.apk"
  else echo "Could not copy to Downloads; the app is in android/ainos.apk" >&2; fi
fi
