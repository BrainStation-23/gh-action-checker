// One document as the file a visitor asked for, saved by the browser. Nothing is sent anywhere.
import type { Words } from '@/lib/words'
import { asMarkdown, asText, type Block } from '@/lib/files/blocks'
import { asPdf } from '@/lib/files/pdf'
import { asXlsx, type Sheet } from '@/lib/files/xlsx'

export type Format = 'pdf' | 'xlsx' | 'md' | 'txt'
export interface Paper {
  name: string
  title: string
  blocks: () => Block[]
  sheets: () => Sheet[]
}

/** Hands a file to the browser to keep. */
export function saveBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob)
  const link = Object.assign(document.createElement('a'), { href: url, download: name })
  link.click()
  window.setTimeout(() => {
    URL.revokeObjectURL(url)
  }, 2000)
}

export async function save(paper: Paper, format: Format, words: Words): Promise<string> {
  const text = (body: string, type: string) => new Blob([body], { type: `${type};charset=utf-8` })
  const writers: Record<Format, () => Blob | Promise<Blob>> = {
    pdf: () => asPdf(paper.blocks(), paper.title, (page, of) => words.t('page.of', { page, of })),
    xlsx: () => asXlsx(paper.sheets()),
    md: () => text(asMarkdown(paper.blocks()), 'text/markdown'),
    txt: () => text(asText(paper.blocks()), 'text/plain'),
  }
  const name = `${paper.name}.${format}`
  saveBlob(await writers[format](), name)
  return name
}
