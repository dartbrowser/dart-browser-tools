import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { URL, fileURLToPath } from 'node:url';

import VueI18n from '@intlify/unplugin-vue-i18n/vite';
import vue from '@vitejs/plugin-vue';
import vueJsx from '@vitejs/plugin-vue-jsx';
import Unocss from 'unocss/vite';
import AutoImport from 'unplugin-auto-import/vite';
import IconsResolver from 'unplugin-icons/resolver';
import Icons from 'unplugin-icons/vite';
import { NaiveUiResolver } from 'unplugin-vue-components/resolvers';
import Components from 'unplugin-vue-components/vite';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import markdown from 'vite-plugin-vue-markdown';
import svgLoader from 'vite-svg-loader';
import { configDefaults } from 'vitest/config';

const baseUrl = process.env.BASE_URL ?? '/';
const packageVersion: string = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8')).version;

// Expose the commit being built (GitHub Actions sets GITHUB_SHA) to the footer.
process.env.VITE_COMMIT_SHA ??= process.env.GITHUB_SHA ?? '';

// Every client-side route the service worker may answer offline: the home page,
// the about page, and each tool's path (plus the old paths that redirect to it).
// Anything else (the dartbrowser.com marketing pages) always goes to the network.
function collectAppRoutes(): string[] {
  const toolsDir = resolve(__dirname, 'src/tools');
  const routes = ['/', '/about-tools'];
  for (const entry of readdirSync(toolsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) {
      continue;
    }
    let source = '';
    try {
      source = readFileSync(resolve(toolsDir, entry.name, 'index.ts'), 'utf-8');
    }
    catch {
      continue;
    }
    for (const match of source.matchAll(/['"](\/[a-z0-9-]+)['"]/g)) {
      routes.push(match[1]);
    }
  }
  return [...new Set(routes)];
}
const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const appRouteRegExps = collectAppRoutes().map(route => new RegExp(`^${escapeRegExp(route)}/?$`));

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    VueI18n({
      runtimeOnly: true,
      jitCompilation: true,
      compositionOnly: true,
      fullInstall: true,
      strictMessage: false,
      include: [
        resolve(__dirname, 'locales/**'),
      ],
    }),
    AutoImport({
      imports: [
        'vue',
        'vue-router',
        '@vueuse/core',
        'vue-i18n',
        {
          'naive-ui': ['useDialog', 'useMessage', 'useNotification', 'useLoadingBar'],
        },
      ],
      vueTemplate: true,
      eslintrc: {
        enabled: true,
      },
    }),
    Icons({ compiler: 'vue3' }),
    vue({
      include: [/\.vue$/, /\.md$/],
    }),
    vueJsx(),
    markdown(),
    svgLoader(),
    VitePWA({
      registerType: 'autoUpdate',
      strategies: 'generateSW',
      workbox: {
        navigateFallback: 'index.html',
        navigateFallbackAllowlist: appRouteRegExps,
        runtimeCaching: [
          {
            // The two largest tool bundles are above the precache size limit;
            // keep them once they have been used so they work offline too.
            urlPattern: /\/tools-assets\/.*\.js$/,
            handler: 'CacheFirst',
            options: { cacheName: 'dart-tools-chunks', expiration: { maxEntries: 40 } },
          },
          {
            urlPattern: /\/tools-assets\/.*\.(?:woff2?|ttf)$/,
            handler: 'CacheFirst',
            options: { cacheName: 'dart-tools-fonts', expiration: { maxEntries: 60 } },
          },
        ],
      },
      manifest: {
        id: '/',
        name: 'Dart Browser Tools',
        short_name: 'Dart Tools',
        description: 'Developer tools that run entirely in your browser. No uploads, no account, works offline.',
        display: 'standalone',
        lang: 'en',
        start_url: `${baseUrl}?utm_source=pwa&utm_medium=pwa`,
        scope: baseUrl,
        orientation: 'any',
        theme_color: '#F7F7F7',
        background_color: '#F7F7F7',
        icons: [
          {
            src: '/favicon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: '/favicon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
          },
        ],
      },
    }),
    Components({
      dirs: ['src/'],
      extensions: ['vue', 'md'],
      include: [/\.vue$/, /\.vue\?vue/, /\.md$/],
      resolvers: [NaiveUiResolver(), IconsResolver({ prefix: 'icon' })],
    }),
    Unocss(),
  ],
  base: baseUrl,
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  define: {
    'import.meta.env.PACKAGE_VERSION': JSON.stringify(packageVersion),
  },
  test: {
    exclude: [...configDefaults.exclude, '**/*.e2e.spec.ts'],
  },
  build: {
    target: 'esnext',
    // Kept apart from dartbrowser.com's own /assets folder when the two are deployed together.
    assetsDir: 'tools-assets',
  },
});
