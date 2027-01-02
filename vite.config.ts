import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.ico', 'icon-192.png', 'icon-512.png', 'icon-192-maskable.png', 'icon-512-maskable.png', 'apple-touch-icon.png', 'splash-heart.png'],
        manifest: {
          name: 'Respira',
          short_name: 'Respira',
          description: 'Plan de reducción hasta el día 0, con cupo diario y registro sin culpa.',
          start_url: '/',
          display: 'standalone',
          background_color: '#12161A',
          theme_color: '#12161A',
          lang: 'es',
          icons: [
            {src: '/favicon.ico', sizes: '16x16 32x32', type: 'image/x-icon'},
            {src: '/icon-192.png', sizes: '192x192', type: 'image/png'},
            {src: '/icon-512.png', sizes: '512x512', type: 'image/png'},
            {src: '/icon-192-maskable.png', sizes: '192x192', type: 'image/png', purpose: 'maskable'},
            {src: '/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable'},
          ],
        },
        workbox: {
          navigateFallback: '/index.html',
          globPatterns: ['**/*.{js,css,html,ico,png,jpg,svg,webmanifest,woff2,mp3}'],
          runtimeCaching: [
            {
              urlPattern: ({url}) => url.pathname.startsWith('/api/'),
              handler: 'NetworkFirst',
              options: {
                cacheName: 'respira-api',
                networkTimeoutSeconds: 8,
              },
            },
            {
              urlPattern: ({url}) =>
                url.hostname.includes('googleapis.com') ||
                url.hostname.includes('firebaseio.com') ||
                url.hostname.includes('firestore.googleapis.com'),
              handler: 'NetworkFirst',
              options: {
                cacheName: 'respira-firebase',
                networkTimeoutSeconds: 8,
              },
            },
          ],
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
      // Cloudflare quick tunnels (and similar HTTPS previews) hit this Host check.
      allowedHosts: ['.trycloudflare.com'],
    },
  };
});
