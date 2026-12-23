// Keeps a page's styles on that page. A stylesheet stays loaded after its page is left, so without this two pages that
// use one class name change each other. Every rule of a page's file only counts inside [data-css~="<file>"].
import { basename } from 'node:path'
import type { Plugin, Rule } from 'postcss'

/** Loaded once and meant for every page. */
const SHARED = new Set([
  'index',
  'fonts',
  'tokens',
  'base',
  'surfaces',
  'liquid',
  'glass',
  'controls',
  'callout',
  'marks',
  'motion',
  'ink',
  'icons',
  'search',
  'outage',
  'trail',
  'trouble',
  'dock',
])
/** What stands above the page: the scope goes after it. */
const ABOVE = /^(?:html|body|:root|\[data-theme)\S*\s+/

export function pageCss(): Plugin {
  return {
    postcssPlugin: 'page-css',
    Once(root) {
      const name = basename(root.source?.input.file ?? '', '.css')
      if (!name || SHARED.has(name)) return
      const scope = `:where([data-css~="${name}"]) `
      root.walkRules((rule: Rule) => {
        const { parent } = rule
        if (parent?.type === 'atrule' && 'name' in parent && parent.name.endsWith('keyframes')) return
        rule.selectors = rule.selectors.map(selector => {
          const above = ABOVE.exec(selector)?.[0] ?? ''
          return above + scope + selector.slice(above.length)
        })
      })
    },
  }
}
