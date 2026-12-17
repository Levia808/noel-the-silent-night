import { defineConfig } from 'vite'
export default defineConfig({ base: './', build: { emptyOutDir: true, chunkSizeWarningLimit: 1600 } })
