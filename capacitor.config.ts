import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.tunevio.app',
  appName: 'Tunevio',
  webDir: 'native-web',
  server: {
    url: 'https://tunevio.com',
    cleartext: false,
  },
  ios: {
    contentInset: 'always',
  },
};

export default config;