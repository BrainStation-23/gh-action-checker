// Writes into index.html what each page needs beside the entry, so theme.js can ask for it while the code is still on its
// way. The list is the table PAGES in src/app/routes.tsx.
import { readFileSync } from 'node:fs'
import type { Plugin, Rollup } from 'vite'

/** One page of the table: its name in the address, its file, what it reads. */
const PAGE = /^ {2}(?:''|(\w+)): page\(\(\) => import\('@\/([^']+)'\), '[^']*'(.*)\),$/gm

function closure(bundle: Rollup.OutputBundle, name: string, seen = new Set<string>()): Set<string> {
  const chunk = bundle[name]
  if (seen.has(name) || chunk?.type !== 'chunk') return seen
  seen.add(name)
  for (const next of chunk.imports) closure(bundle, next, seen)
  return seen
}
function stylesOf(bundle: Rollup.OutputBundle, names: Iterable<string>): string[] {
  return [...names].flatMap(name => {
    const chunk = bundle[name]
    return chunk?.type === 'chunk' ? [...(chunk.viteMetadata?.importedCss ?? [])] : []
  })
}

export function pageLinks(routes: string): Plugin {
  return {
    name: 'page-links',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle }) {
        if (!bundle) return html
        const chunks = Object.values(bundle).filter(one => one.type === 'chunk')
        const entry = closure(bundle, chunks.find(one => one.isEntry)?.fileName ?? '')
        const shared = new Set(stylesOf(bundle, entry))
        const pages = [...readFileSync(routes, 'utf8').matchAll(PAGE)].map(([, name = '', file = '', reads = '']) => {
          const chunk = chunks.find(one => one.facadeModuleId?.endsWith(`/src/${file}.tsx`))
          if (!chunk) throw new Error(`No chunk for the page ${name || '/'}: ${file}`)
          const own = [...closure(bundle, chunk.fileName)].filter(one => !entry.has(one))
          return [
            name,
            {
              css: [...new Set(stylesOf(bundle, own))].filter(one => !shared.has(one)),
              js: own,
              reads: [...reads.matchAll(/'(\w+)'/g)].map(([, read]) => read),
            },
          ]
        })
        if (!pages.length) throw new Error(`No pages found in ${routes}`)
        return html.replace('<script src="/theme.js"', `<script src="/theme.js" data-pages='${JSON.stringify(Object.fromEntries(pages))}'`)
      },
    },
  }
}
