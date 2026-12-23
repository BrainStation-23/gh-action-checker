import '@/styles/index.css'
import { startTransition, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from '@/app/App'
import { Guard } from '@/app/guard'
import { ready } from '@/app/routes'
import { OutagePage } from '@/app/outage'
import { Bones } from '@/app/bones'
import { LANGS } from '@/lib/enums'
import { picturesOnlyWhenMoving } from '@/lib/pictures'

/** A page that is there this soon needs no loading shape, which React would hold for a third of a second. */
const SOON_MS = 160
const first = LANGS.or(document.documentElement.lang, 'en')
const here = Promise.race([
  ready(location, first),
  new Promise(done => {
    window.setTimeout(done, SOON_MS)
  }),
])
if (first === 'bn') void document.fonts.load('400 1em "Potro Sans Bangla"', 'ক')

async function start(root: HTMLElement): Promise<void> {
  await here
  /* in a transition React looks once more before it gives up on data that is already there */
  picturesOnlyWhenMoving()
  startTransition(() => {
    createRoot(root).render(
      <StrictMode>
        <div id="site">
          <Guard>
            <Suspense fallback={<Bones first />}>
              <App first={first} />
            </Suspense>
          </Guard>
        </div>
        <OutagePage />
      </StrictMode>,
    )
  })
}
const root = document.getElementById('root')
if (root) void start(root)

if (import.meta.env.PROD && 'serviceWorker' in navigator)
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined)
  })
