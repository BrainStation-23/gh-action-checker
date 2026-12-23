// How a drawn report comes out of a printer: always light, with its name and the date on every page.
import { useEffect } from 'react'
import type { Digest } from '@/lib/dto'
import type { Lang } from '@/lib/enums.generated'

/** The numerals a page counts itself in. */
const COUNTED: Readonly<Record<Lang, string>> = { en: 'decimal', bn: 'bengali' }
/** Everything on paper is measured from this size of text. */
const TEXT: Readonly<Record<Lang, string>> = { en: '11.6px/1.55', bn: '12px/1.6' }
const quoted = (text: string) => `"${text.replace(/[\\"<>\n]/g, ' ')}"`

/** What stands in the margins of every page, and what is not the page's own put away. A page rule reads no variable, so
    its words are written into it. */
export const onPaper = ({ title, checked }: Digest, report: string, app: string, lang: Lang): string => `@page digest {
@top-left { content: ${quoted(`${report} · ${title}`)}; }
@top-right { content: ${quoted(checked)}; }
@bottom-left { content: ${quoted(app)}; }
@bottom-right { content: counter(page, ${COUNTED[lang]}) " / " counter(pages, ${COUNTED[lang]}); }
}
@media print {
html:root { font: ${TEXT[lang]} var(--sans); background: none; }
:root::before, body::before, .skip { content: none !important; display: none !important; }
}`

/** Turns the page light while it is printed. */
export function usePaperLook(): void {
  useEffect(() => {
    const root = document.documentElement
    let before: string | undefined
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
      window.removeEventListener('beforeprint', light)
      window.removeEventListener('afterprint', back)
    }
  }, [])
}
