import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { cdnBuild } from './build/cdn.js'

export default defineConfig(({ command, mode }) => {
  const offline = mode === 'offline'
  const cdn = command === 'build' && !offline ? cdnBuild() : {}
  return {
    base: './',
    ...cdn,
    plugins: [react(), offline && viteSingleFile(), ...(cdn.plugins || [])],
    build: offline ? { outDir: 'offline' } : cdn.build,
  }
})
