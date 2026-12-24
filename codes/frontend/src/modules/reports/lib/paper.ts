// How a drawn report comes out of a printer: always light, with its name and the date on every page.
import { useEffect } from 'react'
import type { Digest } from '@/lib/dto'
import type { Lang } from '@/lib/enums.generated'

/** The numerals a page counts itself in. */
const COUNTED: Readonly<Record<Lang, string>> = { en: 'decimal', bn: 'bengali' }
const quoted = (text: string) => `"${text.replace(/[\\"<>\n]/g, ' ')}"`

/** What stands in the margins of every page. A page rule reads no variable, so its words are written into it; the rest of
    how paper looks is in styles/digests.css and at the end of base.css. */
export const onPaper = (
  { title, checked }: Pick<Digest, 'title' | 'checked'>,
  report: string,
  app: string,
  lang: Lang,
): string => `@page digest {
@top-left { content: ${quoted([report, title].filter(Boolean).join(' · '))}; }
@top-right { content: ${quoted(checked)}; }
@bottom-left { content: ${quoted(app)}; }
@bottom-right { content: counter(page, ${COUNTED[lang]}) " / " counter(pages, ${COUNTED[lang]}); }
}`

/** Tells the style sheet that a report is open, and turns the page light while it is printed. */
export function usePaperLook(): void {
  useEffect(() => {
    const root = document.documentElement
    let before: string | undefined
    root.toggleAttribute('data-paper', true)
    const light = () => {
      before = root.dataset.theme
      root.dataset.theme = 'light'
    }
    const back = () => {
      if (before) root.dataset.theme = before
    }
    window.addEventListener('beforeprint', light)
    window.addEventListener('afterprint', back)
    return () => {
      root.removeAttribute('data-paper')
      window.removeEventListener('beforeprint', light)
      window.removeEventListener('afterprint', back)
    }
  }, [])
}
