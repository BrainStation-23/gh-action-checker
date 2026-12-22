import { Suspense, useEffect, useState, useTransition } from 'react'
import { Bones, Guard } from '@/app/guard'
import { Routed } from '@/app/routes'
import { Shell } from '@/app/shell'
import { watchFiles } from '@/lib/api'
import type { Lang } from '@/lib/enums.generated'
import { WordsProvider } from '@/lib/words'

export function App({ first }: { first: Lang }) {
  const [lang, setNow] = useState<Lang>(first)
  const [, start] = useTransition()
  const [setLang] = useState(() => (next: Lang) => start(() => setNow(next)))
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])
  useEffect(watchFiles, [])
  return (
    <WordsProvider lang={lang} setLang={setLang}>
      <Shell>
        <Guard>
          <Suspense fallback={<Bones />}>
            <Routed />
          </Suspense>
        </Guard>
      </Shell>
    </WordsProvider>
  )
}
