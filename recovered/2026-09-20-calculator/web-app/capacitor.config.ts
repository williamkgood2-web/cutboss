import type { CapacitorConfig } from '@capacitor/cli';

/**
 * OneSixteenth — offline WebView shell.
 * Loads the built SPA from `www/` (not cutboss.grok.me).
 * applicationId / appId: com.onesixteenth.app
 */
const config: CapacitorConfig = {
  appId: 'com.onesixteenth.app',
  appName: 'OneSixteenth',
  webDir: 'www',
  backgroundColor: '#0b0b0b',
  server: {
    // Use https scheme so absolute asset paths and secure-context APIs work offline.
    androidScheme: 'https',
    // Do NOT set server.url — that would load the remote site instead of the bundled SPA.
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#0b0b0b',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 0,
      backgroundColor: '#0b0b0b',
    },
  },
};

export default config;
