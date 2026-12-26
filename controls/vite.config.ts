import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// This entry is standalone. Tauri continues to serve the notebook from ../dist.
export default defineConfig(({ command }) => ({
  root: 'controls',
  base: command === 'serve' ? '/controls/' : './',
  cacheDir: '../node_modules/.vite-controls',
  publicDir: false,
  server: { host: '127.0.0.1', port: 1423, strictPort: true },
  plugins: [react(), tailwind(), command === 'build' && viteSingleFile()],
  build: {
    outDir: '../artifacts/controls',
    emptyOutDir: false,
    target: ['es2022', 'safari16.4'],
    license: { fileName: 'licenses.md' },
  },
}))
