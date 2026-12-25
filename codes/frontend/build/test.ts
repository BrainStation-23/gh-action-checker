// Runs tests/*.test.ts with Node's own runner. Vite reads the sources, so `@/` and TSX work as they do in the app.
import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

/** The little of a browser that the modules in lib/ touch when they are read. */
const kept = new Map<string, string>()
const storage = {
  getItem: (key: string) => kept.get(key) ?? null,
  setItem: (key: string, value: string) => void kept.set(key, value),
  removeItem: (key: string) => void kept.delete(key),
}
const root = { dataset: {}, lang: 'en', classList: { add() {}, remove() {}, toggle() {} }, matches: () => false, toggleAttribute() {} }
Object.assign(globalThis, {
  window: globalThis,
  addEventListener() {},
  removeEventListener() {},
  matchMedia: () => ({ matches: false, addEventListener() {} }),
  location: new URL('http://127.0.0.1/'),
  history: { state: null, replaceState() {}, pushState() {} },
  document: { documentElement: root, addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [] },
})
for (const name of ['localStorage', 'sessionStorage']) Object.defineProperty(globalThis, name, { value: storage, configurable: true })

const folder = fileURLToPath(new URL('../tests/', import.meta.url))
const server = await createServer({ appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true } })
try {
  for (const file of readdirSync(folder)) if (file.endsWith('.test.ts')) await server.ssrLoadModule(folder + file)
} finally {
  await server.close()
}
