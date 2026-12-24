// Tells public/theme.js, which runs before any code of the pages, which languages there are.
import type { Plugin } from 'vite'

export const pageLangs = (langs: readonly string[]): Plugin => ({
  name: 'page-langs',
  transformIndexHtml: html => html.replace('<script src="/theme.js"', `<script src="/theme.js" data-langs="${langs.join(' ')}"`),
})
