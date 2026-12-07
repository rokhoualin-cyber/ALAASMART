#!/usr/bin/env bash
# Build a debug APK for ISLAM SMART from the repository root.
set -euo pipefail
cd "$(dirname "$0")"

if [ ! -f ".env" ] && [ -f "env.example" ]; then
  cp env.example .env
fi

if ! command -v java >/dev/null 2>&1; then
  echo "Erreur: Java/JDK 17 est requis." >&2
  exit 1
fi

if [ -z "${ANDROID_HOME:-}" ] && [ -z "${ANDROID_SDK_ROOT:-}" ]; then
  echo "Erreur: ANDROID_HOME ou ANDROID_SDK_ROOT doit pointer vers Android SDK." >&2
  exit 1
fi

if command -v pnpm >/dev/null 2>&1 && [ -f "pnpm-lock.yaml" ]; then
  pnpm install
  pnpm add -D @capacitor/cli@^7 @capacitor/core@^7 @capacitor/android@^7
  pnpm build:web
else
  npm install --legacy-peer-deps
  npm install --no-save --legacy-peer-deps @capacitor/cli@^7 @capacitor/core@^7 @capacitor/android@^7
  npm run build:web
fi

if [ ! -d "android" ]; then
  npx cap add android
fi

node patch-android-tv.mjs
npx cap sync android
chmod +x android/gradlew
(
  cd android
  ./gradlew assembleDebug --no-daemon
)

echo "APK: android/app/build/outputs/apk/debug/app-debug.apk"