import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.tunevio.app',
  appName: 'Tunevio',
  webDir: 'native-web',
  backgroundColor: '#000000',
  server: {
    url: 'https://tunevio.com',
    cleartext: false,
    // The main webview stays on Tunevio. Social providers use AuthenticationServices.
    allowNavigation: ['tunevio.com', 'www.tunevio.com'],
  },
  // Native auth results contain session credentials; never log bridge traffic.
  loggingBehavior: 'none',
  appendUserAgent: 'TunevioApp',
  ios: {
    backgroundColor: '#000000',
    contentInset: 'always',
  },
};

export default config;