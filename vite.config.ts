import { defineConfig } from 'vite'
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 900 } }) // relative paths, so it works from any folder on any host
