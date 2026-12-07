/**
 * Configuration Capacitor — enveloppe Android / Android TV de ROKHOU CINEMA.
 *
 * Le type `CapacitorConfig` n'est pas importé depuis `@capacitor/cli` afin que
 * le projet reste compilable sans la dépendance installée. Le CLI Capacitor
 * charge ce fichier directement.
 */
const config = {
  appId: 'com.rokhou.cinema',
  appName: 'ROKHOU CINEMA',
  webDir: 'dist',
  android: {
    // Les flux IPTV sont souvent servis en HTTP simple : sans cela, la WebView
    // bloque le contenu mixte et les chaînes ne démarrent pas.
    allowMixedContent: true,
    backgroundColor: '#08090D',
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;
