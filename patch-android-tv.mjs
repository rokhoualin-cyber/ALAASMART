#!/usr/bin/env node
/**
 * Adapte le AndroidManifest généré par Capacitor pour Android TV :
 * - orientation paysage (téléviseurs et box)
 * - catégorie LEANBACK_LAUNCHER (apparaît sur l'écran d'accueil TV)
 * - déclaration leanback + écran tactile non requis
 * - bannière TV
 *
 * Idempotent : relancer le script ne duplique rien.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const manifestPath = 'android/app/src/main/AndroidManifest.xml';

if (!existsSync(manifestPath)) {
  console.error(`Manifest introuvable : ${manifestPath}`);
  console.error("Lancez d'abord « npx cap add android ».");
  process.exit(1);
}

let xml = readFileSync(manifestPath, 'utf8');
const before = xml;

if (!xml.includes('android.software.leanback')) {
  xml = xml.replace(
    /<application\b/,
    `    <uses-feature android:name="android.software.leanback" android:required="false" />\n    <uses-feature android:name="android.hardware.touchscreen" android:required="false" />\n\n    <application`,
  );
}

if (!xml.includes('android:banner=')) {
  xml = xml.replace(
    /<application\b([^>]*)>/,
    (match, attrs) => `<application${attrs} android:banner="@mipmap/ic_launcher">`,
  );
}

if (!xml.includes('android:screenOrientation="landscape"')) {
  xml = xml.replace(/<activity\b([^>]*)>/, (match, attrs) => {
    if (attrs.includes('android:screenOrientation')) return match;
    return `<activity${attrs} android:screenOrientation="landscape">`;
  });
}

if (!xml.includes('android.intent.category.LEANBACK_LAUNCHER')) {
  xml = xml.replace(
    /(<category android:name="android\.intent\.category\.LAUNCHER" \/>)/,
    `$1\n            <category android:name="android.intent.category.LEANBACK_LAUNCHER" />`,
  );
}

if (xml === before) {
  console.log('AndroidManifest déjà adapté pour Android TV.');
} else {
  writeFileSync(manifestPath, xml, 'utf8');
  console.log('AndroidManifest adapté pour Android TV (paysage + Leanback).');
}
