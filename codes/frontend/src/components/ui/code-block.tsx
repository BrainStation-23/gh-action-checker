// A piece of code inside a document: its language, a button that copies it, and the code in its colours.
import { CodeLines } from '@/components/ui/code-lines'
import { CopyButton } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { kindOfFence } from '@/lib/highlight'
import { useWords } from '@/lib/words'

const ICONS: Readonly<Record<string, string>> = {
  sh: 'b-bash',
  ps1: '/logos/powershell.svg',
  json: 'b-json',
  yaml: 'b-yaml',
  yml: 'b-yaml',
  ts: 'b-ts',
  tsx: 'b-ts',
  js: 'b-js',
  html: 'b-html',
  css: 'b-css',
  md: 'b-md',
  txt: 'txt',
  sql: 'database',
  cs: '/logos/dotnet.svg',
  py: '/logos/python.svg',
  dockerfile: 'it-docker',
}

export function CodeBlock({ code, lang }: { code: string; lang: string }) {
  const { translate } = useWords()
  const { ending, title, grammar } = kindOfFence(lang)
  return (
    <figure className="md-code">
      <figcaption>
        <Icon name={ICONS[ending] ?? 'code'} />
        {title}
        <CopyButton text={code} label={translate('copy.code')} />
      </figcaption>
      <pre tabIndex={0}>
        <CodeLines text={code} grammar={grammar} />
      </pre>
    </figure>
  )
}
