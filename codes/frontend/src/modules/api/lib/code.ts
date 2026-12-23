// The question behind an example as code to copy. The names are those of the tools, so they need no translation.
import type { Asked } from '@/lib/dto'

export const TONGUES = [
  { value: 'curl', label: 'curl', icon: 'terminal', grammar: 'hash' },
  { value: 'js', label: 'JavaScript', icon: 'b-js', grammar: 'c' },
  { value: 'python', label: 'Python', icon: '/logos/python.svg', grammar: 'hash' },
] as const
export type Tongue = (typeof TONGUES)[number]['value']

const JSON_TYPE = 'Content-Type'
const quoted = (text: string) => `'${text.replaceAll("'", String.raw`'\''`)}'`
const string = (text: string) => `'${text.replaceAll('\\', '\\\\').replaceAll("'", String.raw`\'`)}'`
const indented = (text: string, indent: string) => text.split('\n').join(`\n${indent}`)

function curl({ method, headers, body }: Asked, url: string): string {
  const parts = [`curl ${quoted(url)}`]
  if (method === 'POST' && !body) parts[0] = `curl -X POST ${quoted(url)}`
  for (const [name, value] of Object.entries(headers)) if (!body || name !== JSON_TYPE) parts.push(`-H ${quoted(`${name}: ${value}`)}`)
  if (body) parts.push(`--json ${quoted(JSON.stringify(body))}`)
  return parts.join(' \\\n  ')
}

function javascript({ method, headers, body }: Asked, url: string): string {
  const options = [
    ...(method === 'POST' ? [`method: 'POST',`] : []),
    ...(Object.keys(headers).length
      ? [
          `headers: { ${Object.entries(headers)
            .map(([name, value]) => `${string(name)}: ${string(value)}`)
            .join(', ')} },`,
        ]
      : []),
    ...(body ? [`body: JSON.stringify(${indented(JSON.stringify(body, null, 2), '  ')}),`] : []),
  ]
  const asked = options.length ? `fetch(${string(url)}, {\n  ${options.join('\n  ')}\n})` : `fetch(${string(url)})`
  return `const answer = await ${asked}\nconsole.log(answer.status, await answer.text())`
}

function python({ method, headers, body }: Asked, url: string): string {
  const own = Object.entries(headers).filter(([name]) => !body || name !== JSON_TYPE)
  const given = [
    string(url),
    ...(own.length ? [`headers={${own.map(([name, value]) => `${string(name)}: ${string(value)}`).join(', ')}}`] : []),
    ...(body ? [`json=${indented(JSON.stringify(body, null, 4), '    ')}`] : []),
    'timeout=30',
  ]
  return `import requests\n\nanswer = requests.${method.toLowerCase()}(\n    ${given.join(',\n    ')},\n)\nprint(answer.status_code, answer.text)`
}

const MAKERS: Readonly<Record<Tongue, (asked: Asked, url: string) => string>> = { curl, js: javascript, python }
export const codeOf = (tongue: Tongue, asked: Asked): string => MAKERS[tongue](asked, location.origin + asked.path)
