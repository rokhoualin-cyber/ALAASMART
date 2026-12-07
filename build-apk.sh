#!/usr/bin/env bash
# Génère un APK debug de ROKHOU CINEMA à partir du code source.
# Prérequis : Node 20+, JDK 17, Android SDK (ANDROID_HOME défini).
set -euo pipefail
cd "$(dirname "$0")/.."

# --- 0. Environnement -------------------------------------------------------
if [ ! -f ".env" ] && [ -f ".env.example" ]; then
  cp .env.example .env
  echo "==> .env créé depuis .env.example"
fi

if [ -z "${ANDROID_HOME:-}" ] && [ -z "${ANDROID_SDK_ROOT:-}" ]; then
  echo "ATTENTION : ANDROID_HOME n'est pas défini. Gradle risque d'échouer."
  echo "            Installez Android Studio puis exportez ANDROID_HOME."
fi

if command -v pnpm >/dev/null 2>&1 && [ -f "pnpm-lock.yaml" ]; then
  PM="pnpm"
  INSTALL="$PM install"
  ADD_DEV="$PM add -D"
  ADD="$PM add"
else
  PM="npm"
  INSTALL="$PM install --legacy-peer-deps"
  ADD_DEV="$PM install --save-dev --legacy-peer-deps"
  ADD="$PM install --legacy-peer-deps"
fi

echo "==> 1/6 Installation des dépendances du projet ($PM)"
$INSTALL

echo "==> 2/6 Installation de Capacitor"
$ADD_DEV @capacitor/cli@^7
$ADD @capacitor/core@^7 @capacitor/android@^7

echo "==> 3/6 Build web (dossier dist/)"
npx vite build

echo "==> 4/6 Plateforme Android"
if [ ! -d "android" ]; then
  npx cap add android
fi
node scripts/patch-android-tv.mjs

echo "==> 5/6 Synchronisation des assets web"
npx cap sync android

echo "==> 6/6 Compilation de l'APK debug"
cd android
./gradlew assembleDebug
cd ..

echo ""
echo "APK généré : android/app/build/outputs/apk/debug/app-debug.apk"
