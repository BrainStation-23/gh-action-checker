import { Suspense, useEffect, useRef, useState, useTransition } from 'react'
import { Bones } from '@/app/bones'
import { Guard } from '@/app/guard'
import { outageWords } from '@/app/outage'
import { Routed } from '@/app/routes'
import { Shell } from '@/app/shell'
import { ready } from '@/app/routes'
import { say } from '@/components/ui/toast'
import { ask } from '@/lib/api'
import { crossfade } from '@/lib/crossfade'
import type { Lang } from '@/lib/enums.generated'
import { nameSite } from '@/lib/lang'
import { keepPace } from '@/lib/pace'
import { Trouble } from '@/lib/trouble'
import { WordsProvider } from '@/lib/words'

export function App({ first }: { first: Lang }) {
  const [lang, setNow] = useState<Lang>(first)
  const [, start] = useTransition()
  const spoken = useRef<() => void>(undefined)
  const [speak] = useState(() => (next: Lang) => {
    start(() => {
      setNow(next)
    })
    /* asked for the language that is there already: nothing will change, so there is nothing to wait for */
    if (document.documentElement.lang === next) return Promise.resolve()
    return new Promise<void>(done => {
      spoken.current = done
    })
  })
  const [setLang] = useState(() => (next: Lang) => {
    Promise.all([ask('site', next), ask('lang', next)]).then(
      () => void crossfade(ready(location, next), () => speak(next)),
      (error: unknown) => {
        say(outageWords().translate('lang.lost'))
        if (error instanceof Trouble) void error.again()
      },
    )
  })
  useEffect(() => {
    const root = document.documentElement
    /* even the same language written again has the styles of the whole page worked out anew */
    if (root.lang !== lang) {
      root.lang = lang
      nameSite(lang)
    }
    spoken.current?.()
  }, [lang])
  useEffect(keepPace, [])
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
