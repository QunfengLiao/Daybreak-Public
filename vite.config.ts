import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { downloadCode } from './scripts/download-code.mjs'

const host = process.env.TAURI_DEV_HOST
export default defineConfig(({ mode }) => ({
  define: {
    __DAYBREAK_DOWNLOAD__: JSON.stringify(downloadCode(process.env.DAYBREAK_DOWNLOAD_URL, process.env.DAYBREAK_POSTER_TEST === '1')),
  },
  // The standalone web preview can stay open while Tauri manages its own Vite process.
  cacheDir: mode === 'desktop' ? 'node_modules/.vite-desktop' : undefined,
  plugins: [react(), tailwind()],
  clearScreen: false,
  server: {
    port: mode === 'desktop' ? 1422 : 1420,
    strictPort: true,
    host: host || 'localhost',
    hmr: host ? { protocol: 'ws', host, port: 1421 } : undefined,
    watch: { ignored: ['**/src-tauri/**', '**/.tools/**'] },
  },
  build: {
    target: ['es2022', 'safari16.4'],
    license: { fileName: 'licenses.md' },
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'react-runtime', test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            // Keep shared dialog, popover and positioning primitives reusable
            // without deferring the first render of the focus ledger.
            { name: 'ui-primitives', test: /[\\/]node_modules[\\/](?:@radix-ui|radix-ui|@floating-ui)[\\/]/ },
            // Keep the illustrations and image catalogues together, available offline.
            { name: 'paper-art', test: /[\\/](?:components[\\/]Bookplate(?:Art)?\.tsx|features[\\/]focus[\\/](?:FocusArt|Seascape)\.tsx|controls[\\/]src[\\/]Coast\.tsx|postcards[\\/](?:editions|photography)\.json)$/ },
          ],
        },
      },
    },
  },
}))
