import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// https://vitejs.dev/config/
export default defineConfig({
  base: './', // Fixed to './' for Capacitor/Mobile relative paths
  plugins: [
    react(),
    VitePWA({
      strategies: 'generateSW',
      registerType: 'autoUpdate',
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        maximumFileSizeToCacheInBytes: 5000000, // 5MB
        skipWaiting: true,
        clientsClaim: true,
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365 // 1 year
              }
            }
          }
        ]
      },
      includeAssets: ['logo.png'],
      manifest: {
        name: 'Fluxos',
        short_name: 'Fluxos',
        description: 'Your Personal Music Laboratory',
        theme_color: '#1a1a1a',
        start_url: './', // Relative to base path
        scope: './',     // Relative to base path
        display: 'standalone',
        icons: [
          {
            src: 'logo.png',
            sizes: '512x512',
            type: 'image/png',
          },
        ],
      },
    }),
  ],
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    minify: 'terser',
      terserOptions: {
        compress: {
          drop_console: true,
          drop_debugger: true
        }
      },
    rollupOptions: {
      output: {
        // Vite 8 (Rolldown) only supports the function form of manualChunks
        manualChunks: (id) => {
          if (id.includes('/node_modules/')) {
            // Vendor chunk for React runtime
            if (/[/\\]node_modules[/\\](react|react-dom)[/\\]/.test(id)) return 'vendor';
            return undefined;
          }
          // Effect DSP modules grouped by family
          const effect = id.match(/[\\/]utils[\\/]effects[\\/](\w+)\.m?[jt]s$/);
          if (!effect) return undefined;
          switch (effect[1]) {
            case 'saturation':
            case 'bitcrusher':
              return 'distortion';
            case 'flanger':
            case 'tremolo':
            case 'lfo':
              return 'modulation';
            case 'muffle':
              return 'spatial';
            default:
              return undefined;
          }
        },
        chunkFileNames: (chunkInfo) => {
          const facadeModuleId = chunkInfo.facadeModuleId
            ? chunkInfo.facadeModuleId.split('/').pop()?.replace(/\.\w+$/, '')
            : 'chunk';
          return `js/${facadeModuleId}-[hash].js`;
        }
      }
    }
  },
  optimizeDeps: {
    include: ['react', 'react-dom'],
    exclude: ['@vite/client', '@vite/env']
  },
  resolve: {
    alias: {
      'jsmediatags': 'jsmediatags/dist/jsmediatags.min.js'
    }
  },
  define: {
    'global': 'window'
  }
});