import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.supernvx.fluxos',
  appName: 'Fluxos',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  },
  android: {
    captureInput: true,
    // Enable background audio playback
    backgroundColor: '#111827'
  },
  plugins: {
    // Keep the media session service alive across play/pause for stable
    // notification and Bluetooth AVRCP control routing.
    MediaSession: {
      foregroundService: 'always'
    },
    // Background audio configuration
    CapacitorHttp: {
      enabled: false // Disable to ensure offline functionality
    }
  }
};

export default config;
