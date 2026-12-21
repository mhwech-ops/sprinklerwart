import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'ch.sprinklerwart.app',
  appName: 'Sprinklerwart',
  webDir: 'dist',
  android: { allowMixedContent: false },
};

export default config;
