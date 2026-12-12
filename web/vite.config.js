import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig(({ mode }) => {
  const offline = mode === 'offline'
  return {
    base: './',
    plugins: [react(), offline && viteSingleFile()],
    build: offline
      ? { outDir: 'offline' }
      : {
          rollupOptions: {
            output: {
              manualChunks: {
                three: ['three'],
                react: ['react', 'react-dom/client'],
              },
            },
          },
        },
  }
})
