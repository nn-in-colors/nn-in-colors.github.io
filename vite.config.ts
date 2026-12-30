import { defineConfig } from 'vite'

export default defineConfig({
  root: 'web',
  base: '/',
  publicDir: false,
  build: { outDir: '../dist', emptyOutDir: true, assetsInlineLimit: 0 },
  server: { fs: { allow: ['web', 'node_modules'] } },
})
