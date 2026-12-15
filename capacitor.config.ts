import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.lapangku.futsal',
  appName: 'FutsalKita',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
    backgroundColor: '#070b12',
  },
};

export default config;
