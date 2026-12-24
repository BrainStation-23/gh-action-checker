// The languages of the pages (codes/backend/resources/config/langs.yml): which one is on, and which comes next.
import { LANG, LANGUAGES, type Lang } from '@/lib/enums.generated'
import { LANGS } from '@/lib/enums'

export const FALLBACK = LANG[0]
/** The language of the page now; public/theme.js chose the first. */
export const pageLang = (): Lang => LANGS.or(document.documentElement.lang, FALLBACK)
export const nextLang = (lang: Lang): Lang => LANG[(LANG.indexOf(lang) + 1) % LANG.length] ?? FALLBACK

/** Has the face of a language's own letters fetched now, not when the first word needs it: styles/fonts.css says which it is. */
export function fetchFace(lang: Lang): void {
  const { fontFamily } = getComputedStyle(document.documentElement)
  document.fonts.load(`1em ${fontFamily}`, LANGUAGES[lang].name).catch(() => undefined)
}

/** The site put on a phone's screen from here on has its name in this language. */
export function nameSite(lang: Lang): void {
  const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')
  if (!link) return
  const address = new URL(link.href)
  address.searchParams.set('lang', lang)
  link.href = address.href
}
