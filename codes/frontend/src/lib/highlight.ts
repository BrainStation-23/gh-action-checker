// What each kind of file is called, its colour and icon, and a small highlighter: one pass over the text, one
// pattern per family of languages. Add a language by adding a row.
const words = (text: string) => text.split(' ').join('|')
const STRINGS = String.raw`"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'`
const TAIL = String.raw`(?<n>\b\d[\w.]*\b)|(?<f>\b[A-Za-z_$][\w$]*(?=\s*\())|(?<t>\b[A-Z]\w*\b)`
const C_WORDS = words(
  'abstract as async await base bool boolean break byte case catch char class const constructor continue data debugger decimal default defer delete do double else enum export extends extern false final finally float fn for foreach from fun func function get go if implements import in instanceof int interface internal is let long match mut nameof namespace new null object of out override package partial private protected public readonly record ref required return sealed select set short static string struct super switch this throw throws true try type typeof undefined use using val var virtual void when where while with yield',
)
const HASH_WORDS = words(
  'and as assert async await begin break case class continue def del do done echo elif else end ensure esac except exec export false False fi finally for from function global if import in is lambda let local match module next nil None nonlocal not null or pass raise redo require rescue retry return self set then true True try undef unless until when while with yield',
)
const SQL_WORDS = words(
  'add all alter and as asc begin between by cascade case check column commit constraint create cross database default delete desc distinct drop else end exists foreign from full group having if in index inner insert into is join key left like limit not null on or order outer primary references returning right rollback select set table then trigger union unique update using values view when where with',
)
const make =
  (source: string, flags = 'g') =>
  () =>
    new RegExp(source, flags)
const GRAMMARS: Record<string, () => RegExp> = {
  c: make(
    String.raw`(?<c>\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|(?![\s\S])))|(?<s>${STRINGS}|\x60(?:\\.|[^\x60\\])*\x60)|(?<a>@\w+|^\s*#\w+)|(?<k>\b(?:${C_WORDS})\b)|${TAIL}`,
    'gm',
  ),
  hash: make(
    String.raw`(?<c>#[^\n]*)|(?<s>"""[\s\S]*?(?:"""|(?![\s\S]))|'''[\s\S]*?(?:'''|(?![\s\S]))|${STRINGS})|(?<a>@[\w.]+|\$\{?\w+\}?)|(?<k>\b(?:${HASH_WORDS})\b)|${TAIL}`,
  ),
  yaml: make(
    String.raw`(?<c>(?:^|\s)#[^\n]*)|(?<p>^\s*(?:- )?[\w./"'-]+(?=\s*[:=](?:\s|$)))|(?<k>^\s*\[[^\]\n]+\]|\b(?:true|false|null|yes|no)\b)|(?<s>${STRINGS})|(?<a>\$\{?\{?[\w. ]+\}?\}?)|(?<n>\b\d[\d.]*\b)`,
    'gm',
  ),
  json: make(
    String.raw`(?<p>"(?:\\.|[^"\\\n])*"(?=\s*:))|(?<s>"(?:\\.|[^"\\\n])*")|(?<k>\b(?:true|false|null)\b)|(?<n>-?\b\d[\d.eE+-]*)|(?<c>\/\/[^\n]*)`,
  ),
  css: make(
    String.raw`(?<c>\/\*[\s\S]*?(?:\*\/|(?![\s\S])))|(?<s>${STRINGS})|(?<k>@[\w-]+)|(?<p>--?[\w-]+(?=\s*:)|\b[a-z-]+(?=\s*:\s))|(?<n>#[\da-fA-F]{3,8}\b|-?\b\d[\d.]*(?:[a-z]+|%)?)|(?<f>[\w-]+(?=\())|(?<t>[.#][\w-]+)`,
  ),
  tag: make(
    String.raw`(?<c><!--[\s\S]*?(?:-->|(?![\s\S])))|(?<k><\/?[\w:.-]+|\/?>)|(?<p>[\w:@.()[\]*#-]+(?==["']))|(?<s>"[^"]*"|'[^']*')|(?<a>\{\{[\s\S]*?\}\}|@\w+)`,
  ),
  sql: make(String.raw`(?<c>--[^\n]*|\/\*[\s\S]*?(?:\*\/|(?![\s\S])))|(?<s>'(?:''|[^'])*')|(?<k>\b(?:${SQL_WORDS})\b)|${TAIL}`, 'gi'),
  docker: make(
    String.raw`(?<c>^\s*#[^\n]*)|(?<k>^\s*(?:FROM|RUN|CMD|LABEL|EXPOSE|ENV|ADD|COPY|ENTRYPOINT|VOLUME|USER|WORKDIR|ARG|HEALTHCHECK|SHELL|ONBUILD|STOPSIGNAL)\b|\bAS\b)|(?<s>${STRINGS})|(?<a>\$\{?\w+\}?|--[\w-]+)|(?<n>\b\d[\d.]*\b)`,
    'gm',
  ),
}
/* extension: [name, hue, grammar, icon] */
type Row = [string, number, string, string?]
const KINDS: Record<string, Row> = {
  ts: ['TypeScript', 255, 'c'],
  tsx: ['TSX', 255, 'c'],
  js: ['JavaScript', 90, 'c'],
  jsx: ['JSX', 90, 'c'],
  mjs: ['JavaScript', 90, 'c'],
  cjs: ['JavaScript', 90, 'c'],
  cs: ['C#', 145, 'c'],
  java: ['Java', 50, 'c'],
  kt: ['Kotlin', 300, 'c'],
  go: ['Go', 215, 'c'],
  rs: ['Rust', 40, 'c'],
  php: ['PHP', 280, 'c'],
  dart: ['Dart', 210, 'c'],
  swift: ['Swift', 35, 'c'],
  prisma: ['Prisma', 265, 'c'],
  py: ['Python', 245, 'hash'],
  rb: ['Ruby', 20, 'hash'],
  sh: ['Shell', 140, 'hash'],
  ps1: ['PowerShell', 245, 'hash'],
  env: ['Environment', 110, 'yaml', 'sliders'],
  example: ['Example', 110, 'yaml', 'sliders'],
  html: ['HTML', 35, 'tag'],
  xml: ['XML', 160, 'tag'],
  svg: ['SVG', 60, 'tag', 'f-image'],
  vue: ['Vue', 155, 'tag'],
  csproj: ['Project', 300, 'tag', 'sliders'],
  cshtml: ['Razor', 300, 'tag'],
  css: ['CSS', 290, 'css'],
  scss: ['SCSS', 350, 'css'],
  sql: ['SQL', 60, 'sql', 'sheet'],
  json: ['JSON', 100, 'json', 'f-data'],
  yml: ['YAML', 15, 'yaml', 'f-data'],
  yaml: ['YAML', 15, 'yaml', 'f-data'],
  toml: ['TOML', 45, 'yaml', 'f-data'],
  ini: ['INI', 110, 'yaml', 'sliders'],
  md: ['Markdown', 235, '', 'f-doc'],
  txt: ['Text', 235, '', 'f-doc'],
  csv: ['CSV', 150, '', 'sheet'],
  lock: ['Lock file', 80, '', 'f-lock'],
  png: ['Image', 330, '', 'f-image'],
  jpg: ['Image', 330, '', 'f-image'],
  jpeg: ['Image', 330, '', 'f-image'],
  gif: ['Image', 330, '', 'f-image'],
  webp: ['Image', 330, '', 'f-image'],
  ico: ['Image', 330, '', 'f-image'],
}
const NAMES: [RegExp, Row | null, string?][] = [
  [/^(docker-)?compose.*\.ya?ml$/i, ['Compose', 225, 'yaml', 'it-docker']],
  [/^dockerfile/i, ['Dockerfile', 225, 'docker', 'it-docker']],
  [/^makefile$/i, ['Makefile', 140, 'hash']],
  [/\.(test|spec)\.[jt]sx?$|tests?\.cs$|^test_.*\.py$/i, null, 'f-test'],
  [/(-lock\.(json|yaml)|\.lock)$/i, ['Lock file', 80, 'json', 'f-lock']],
  [/^\.(git|docker|eslint|prettier|npm)ignore$/i, ['Ignore list', 110, 'yaml', 'sliders']],
  [/^\./, null, 'sliders'],
]

export interface Kind {
  title: string
  hue: number
  grammar: string
  icon: string
  image: boolean
}
export function kindOf(path: string): Kind {
  const name = path.split('/').pop() ?? path
  const rule = NAMES.find(([test]) => test.test(name))
  const [title, hue, grammar, icon] = rule?.[1] ?? KINDS[name.split('.').pop()?.toLowerCase() ?? ''] ?? ['File', 262, '', 'file']
  return { title, hue, grammar, icon: rule?.[2] ?? icon ?? 'f-code', image: title === 'Image' || /\.svg$/i.test(name) }
}

/* What the first line of a code block calls its language, where that is not the ending of its files. */
const FENCES: Readonly<Record<string, string>> = {
  '': 'txt',
  text: 'txt',
  plaintext: 'txt',
  bash: 'sh',
  shell: 'sh',
  zsh: 'sh',
  console: 'sh',
  powershell: 'ps1',
  csharp: 'cs',
  'c#': 'cs',
  python: 'py',
  javascript: 'js',
  typescript: 'ts',
  markdown: 'md',
}
interface Fence {
  ending: string
  title: string
  grammar: string
}
/** The language of a code block; one without a colouring of its own keeps the name it came with. */
export function kindOfFence(lang: string): Fence {
  const word = lang.toLowerCase()
  const ending = FENCES[word] ?? word
  const { title, grammar } = kindOf(ending === 'dockerfile' ? ending : `code.${ending}`)
  return { ending, title: title === 'File' ? lang : title, grammar }
}

/* Lines of [class, text] pieces; a comment or string over several lines is cut at each line end. */
export type Piece = [string, string]
export function paintText(text: string, grammar: string): Piece[][] {
  const lines: Piece[][] = [[]]
  const put = (cls: string, part: string) =>
    part.split('\n').forEach((piece, index) => {
      if (index) lines.push([])
      if (piece) lines[lines.length - 1]?.push([cls, piece])
    })
  const pattern = GRAMMARS[grammar]?.()
  if (!pattern) {
    put('', text)
    return lines
  }
  let last = 0
  for (const match of text.matchAll(pattern)) {
    if (match.index > last) put('', text.slice(last, match.index))
    put(Object.entries(match.groups ?? {}).find(([, part]) => Boolean(part))?.[0] ?? '', match[0])
    last = match.index + match[0].length
  }
  put('', text.slice(last))
  return lines
}

/** A whole file: every kind of line break counts, and the last one starts no line. */
export const paintFile = (text: string, grammar: string): Piece[][] => paintText(text.replace(/\r\n?/g, '\n').replace(/\n$/, ''), grammar)
