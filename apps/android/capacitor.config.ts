import type { CapacitorConfig } from '@capacitor/cli';

// The Android app packages the mobile build of apps/web
// (npm run build:mobile -w apps/web). This folder is itself the Gradle project.
const config: CapacitorConfig = {
  appId: 'app.ascuita',
  appName: 'Ascuita',
  webDir: '../web/dist',
  android: {
    path: '.',
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      showSpinner: false,
    },
    StatusBar: {
      overlaysWebView: false,
    },
    FirebaseAuthentication: {
      providers: ['google.com'],
    },
  },
};

export default config;
