import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.tunevio.app',
  appName: 'Tunevio',
  webDir: 'native-web',
  server: {
    url: 'https://tunevio.com',
    cleartext: false,
    appendUserAgent: 'TunevioApp',
    // Keep sign-in pages inside the app instead of opening Safari (App Review 4.0).
    allowNavigation: ['tunevio.com', 'www.tunevio.com', 'oauth.lovable.app', '*.lovable.app', '*.supabase.co', 'appleid.apple.com'],
  },
  ios: {
    contentInset: 'always',
  },
};

export default config;