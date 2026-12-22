import '@/styles/index.css'
import { StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from '@/app/App'
import { Bones, Guard } from '@/app/guard'
import { ask } from '@/lib/api'
import { LANGS } from '@/lib/enums'

const first = LANGS.or(document.documentElement.lang, 'en')
void ask('lang', first)
void ask('site', first)

const root = document.getElementById('root')
if (root)
  createRoot(root).render(
    <StrictMode>
      <Guard>
        <Suspense fallback={<Bones />}>
          <App first={first} />
        </Suspense>
      </Guard>
    </StrictMode>,
  )
