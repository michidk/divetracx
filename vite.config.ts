import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'
import { defineConfig } from 'vite'
import { devMigrations } from './scripts/vite-dev-migrations'

const divetracxEdition = process.env.DIVETRACX_EDITION ?? 'standard'
if (divetracxEdition !== 'standard' && divetracxEdition !== 'demo') {
  throw new Error('DIVETRACX_EDITION must be standard or demo')
}

const demoMedia = [
  'profile-diver.webp',
  'wreck-diver-front.webp',
  'wreck-diver-back.webp',
  'coral-lantern-reef.webp',
  'azure-step-wall.webp',
  'north-basin-wreck.webp',
].map((filename): [string, string] => [
  `media/demo/${filename}`,
  `scripts/seed-assets/demo/${filename}`,
])

const demoAssets = () => ({
  name: 'divetracx-demo-assets',
  generateBundle(this: {
    environment: { name: string }
    emitFile: (asset: object) => void
  }) {
    if (this.environment.name !== 'client') return
    for (const [fileName, source] of demoMedia) {
      this.emitFile({ type: 'asset', fileName, source: readFileSync(resolve(source)) })
    }
  },
})

export default defineConfig({
  // The demo is a GitHub Pages project site, served below the repository name.
  base: divetracxEdition === 'demo' ? '/divetracx/' : '/',
  server: { allowedHosts: true },
  preview: { allowedHosts: true },
  define: {
    __DIVETRACX_DEMO_MODE__: JSON.stringify(divetracxEdition === 'demo'),
    __DIVETRACX_BUILD_ROOT__: JSON.stringify(resolve('.')),
  },
  resolve: {
    alias:
      divetracxEdition === 'demo'
        ? [{ find: /^@\/db$/, replacement: resolve('src/db/demo.ts') }]
        : [],
    tsconfigPaths: true,
    dedupe: ['react', 'react-dom'],
  },
  plugins: [
    devMigrations(),
    ...(divetracxEdition === 'demo' ? [demoAssets()] : []),
    tailwindcss(),
    tanstackStart(
      divetracxEdition === 'demo'
        ? {
            prerender: {
              enabled: true,
              crawlLinks: true,
              // A page that fails to render fails the build instead of the demo.
              failOnError: true,
              // PGlite is a single connection.
              concurrency: 1,
              // The preview server occasionally drops its first connections.
              retryCount: 3,
              // Sync and API endpoints need server credentials the demo does not have;
              // scripts/write-demo-static-files.ts saves the binary profile card.
              filter: (page) => !/\/settings\/sync|\/api\/|\.png/.test(page.path),
            },
          }
        : {},
    ),
    nitro({
      preset: 'bun',
      routes: {
        ...(divetracxEdition === 'demo'
          ? {}
          : { '/media/**': './src/lib/server/media-handler.ts' }),
        '/profile-card.png': './src/lib/server/profile-card-handler.ts',
      },
    }),
    viteReact(),
  ],
})
