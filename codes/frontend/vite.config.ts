import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import { logosMark } from './build/logos-mark.ts'
import { pageCss } from './build/page-css.ts'
import { pageLangs } from './build/page-langs.ts'
import { pageLinks } from './build/page-links.ts'
import { LANG } from './src/lib/enums.generated.ts'

/* The host stays the one the browser asked for: the backend answers to no other name. */
const BACKEND = { target: process.env.API ?? 'http://127.0.0.1:8770', changeOrigin: false }

/* One file for what three pages or more share: a slow connection feels each small file more than their size. */
const GROUPS = [
  { name: 'first', tags: ['$initial' as const], priority: 2 },
  { name: 'parts', test: /[\\/]src[\\/]/, minShareCount: 3, priority: 1 },
]

export default defineConfig({
  plugins: [react(), pageLangs(LANG), pageLinks(fileURLToPath(new URL('./src/app/routes.tsx', import.meta.url)))],
  define: { LOGOS_MARK: JSON.stringify(logosMark(fileURLToPath(new URL('./public/logos', import.meta.url)))) },
  css: { postcss: { plugins: [pageCss()] } },
  resolve: {
    alias: {
      '@words': fileURLToPath(new URL('../backend/resources/lang', import.meta.url)),
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  /* Chrome and Edge 111, Safari 16.4, Firefox 114: what every browser has had since early 2023. */
  build: { assetsInlineLimit: 0, target: 'baseline-widely-available', rolldownOptions: { output: { codeSplitting: { groups: GROUPS } } } },
  server: { host: '127.0.0.1', port: 8772, fs: { allow: ['../..'] }, proxy: { '/api': BACKEND, '/manifest.webmanifest': BACKEND } },
})
