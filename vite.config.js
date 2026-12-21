import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'

export default defineConfig({
  root: 'public',
  publicDir: false,
  plugins: [react(), tailwindcss()],
  server: { fs: { allow: [path.resolve('public'), path.resolve('node_modules')] } },
  build: { outDir: '../dist', emptyOutDir: true },
})
