import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// The hosted build is assembled by build/cdn.js. Development and the
// self-contained offline file use the same picker without external packs.
export default defineConfig(({ mode }) => ({
  base: './',
  define: { __RELEASE__: false, __XMAS_PACKS__: 'null' },
  plugins: [react(), mode === 'offline' && viteSingleFile()],
  build: mode === 'offline' ? { outDir: 'offline' } : {},
}))
