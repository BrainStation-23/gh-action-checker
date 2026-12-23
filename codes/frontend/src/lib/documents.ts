// The files of the results and the question paper. The server writes them, in the language of the page.
import type { DocumentFormat, DocumentName, ExportFormat, Lang } from '@/lib/enums.generated'
import type { Learner, Module } from '@/lib/dto'
import { useRoute } from '@/lib/router'
import { useWords } from '@/lib/words'

export const FORMAT_ICON: Readonly<Record<ExportFormat | DocumentFormat, string>> = {
  xlsx: 'sheet',
  pdf: 'print',
  md: 'md',
  csv: 'csv',
  json: 'json',
  html: 'html',
  docx: 'paper',
  tsv: 'table',
  yaml: 'b-yaml',
  txt: 'txt',
}

interface Asked {
  module: string
  /** The learners or the projects that go in; all of them when empty. */
  of?: readonly string[]
  until?: string
  missing?: string | null
}
const asked = ({ module, of = [], until = '', missing }: Asked, lang: Lang): string => {
  const query = new URLSearchParams({ module, lang })
  if (of.length) query.set('of', of.join(','))
  if (until) query.set('until', until)
  if (missing) query.set('missing', missing)
  return query.toString()
}
export const documentFile = (name: DocumentName, form: DocumentFormat, what: Asked, lang: Lang): string =>
  `/api/documents/${name}/file.${form}?${asked(what, lang)}`
/** The moment goes out with its zone: the server's clock may stand in another place. */
export const deadlineFile = (what: Asked & { until: string }, lang: Lang): string =>
  `/api/documents/deadline.ics?${asked({ ...what, until: new Date(what.until).toISOString() }, lang)}`

/** The address of some learners' results as a file. Nothing for nobody. */
export function useResultFile(module: Module, learners: readonly Learner[]): (form: DocumentFormat) => string | null {
  const { lang } = useWords()
  const missing = useRoute().query.get('missing')
  return form =>
    learners.length ? documentFile('results', form, { module: module.key, of: learners.map(({ id }) => id), missing }, lang) : null
}
