// One question and its answer side by side. The status is picked first, then which of its answers.
import { useState, type ReactNode } from 'react'
import { CopyButton } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Segments } from '@/components/ui/segments'
import { useMiddle } from '@/lib/dom'
import type { ApiAnswer, Endpoint } from '@/lib/dto'
import { useWords } from '@/lib/words'
import { Painted } from '@/modules/api/components/Painted'
import { CASE_ICON, idOf, sizeOf, statusIcon, toneOf } from '@/modules/api/lib/cases'
import { codeOf, TONGUES, type Tongue } from '@/modules/api/lib/code'

function Question({ answer }: { answer: ApiAnswer }) {
  const { translate } = useWords()
  const [tongue, setTongue] = useState<Tongue>('curl')
  const grammar = TONGUES.find(one => one.value === tongue)?.grammar ?? ''
  return (
    <section>
      <header>
        <h3>{translate('api.question')}</h3>
        <Segments label={translate('api.question')} options={[...TONGUES]} value={tongue} onPick={setTongue} testid="api-code" />
      </header>
      <Painted text={codeOf(tongue, answer.asked)} grammar={grammar} label={translate('api.copy.code')} />
      <dl className="why-so">
        <div>
          <dt>
            <Icon name={CASE_ICON[answer.case]} />
            {translate('api.when')}
          </dt>
          <dd>{answer.when}</dd>
        </div>
        <div>
          <dt>
            <Icon name="route" />
            {translate('api.do')}
          </dt>
          <dd>{answer.do}</dd>
        </div>
      </dl>
    </section>
  )
}

function Answered({ answer, means, heads }: { answer: ApiAnswer; means: string; heads: Readonly<Record<string, string>> }) {
  const { translate, num } = useWords()
  const size = sizeOf(answer.bytes, num)
  const isJson = answer.headers['Content-Type']?.startsWith('application/json')
  return (
    <section className={`answered ${toneOf(answer.status)}`}>
      <header>
        <h3>{translate('api.answer')}</h3>
        <span className="chip">{answer.status}</span>
        <p>{means}</p>
      </header>
      <dl className="heads">
        {Object.entries(answer.headers).map(([name, value]) => (
          <div key={name} data-tip={heads[name]}>
            <dt>
              <span>{name}</span>
            </dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {answer.body ? (
        <Painted text={answer.body.trimEnd()} grammar={isJson ? 'json' : ''} label={translate('api.copy.answer')} />
      ) : (
        <p className="no-body">
          <Icon name={answer.bytes ? 'file' : 's-na'} />
          {answer.bytes ? translate('api.file.is', { size }) : translate('api.nobody')}
        </p>
      )}
      {answer.cut && <small className="short">{translate('api.short', { size })}</small>}
    </section>
  )
}

/** an answer of more lines has the edge cases beside it, a shorter one above them */
const TALL = 14
/** Many answers of one kind stand side by side: what each is about tells them apart. Any other wears the sign of its kind. */
const ABOUT_ICON: Readonly<Record<string, string>> = {
  learners: 'people',
  group: 'group',
  board: 'board',
  student: 'user',
  csv: 'csv',
  json: 'json',
  md: 'md',
  pdf: 'print',
  xlsx: 'sheet',
  png: 'f-image',
  svg: 'code',
  refs: 'branch',
  ref: 'branch',
  tree: 'folders',
  latest: 'clock',
  text: 'file',
  commits: 'commit',
  commit: 'hash',
  compare: 'plusminus',
  graph: 'fork',
  blame: 'user',
  origins: 'commit',
  search: 'search',
  postman: '/logos/postman.svg',
  'postman-here': 'home',
  'postman-server': 'server',
  insomnia: '/logos/mono/insomnia.svg',
  bruno: '/logos/bruno.svg',
  http: 'terminal',
  'openapi-json': 'json',
  'openapi-yaml': 'b-yaml',
  site: 'setting',
  results: 'results',
  how: 'route',
  guide: 'sign',
  lang: 'txt',
  activity: 'pulse',
  host: 'server',
  tech: 'cube',
  growth: 'trend',
}

interface Props {
  endpoint: Endpoint
  answer: ApiAnswer
  heads: Readonly<Record<string, string>>
  onPick: (answer: ApiAnswer) => void
  /** the edge cases of the address */
  children: ReactNode
}
export function Exchange({ endpoint, answer, heads, onPick, children }: Props) {
  const { translate } = useWords()
  const track = useMiddle<HTMLDivElement>(String(answer.status))
  const statuses = [...new Set(endpoint.cases.map(one => one.status))]
  const same = endpoint.cases.filter(one => one.status === answer.status)
  const means = endpoint.answers.find(([code]) => code === String(answer.status))?.[1] ?? ''
  const pickStatus = (status: number) => {
    const first = endpoint.cases.find(one => one.status === status)
    if (first) onPick(first)
  }
  return (
    <div className="exchange" id="api-exchange">
      <div className="answers-bar">
        <div className="seg statuses" role="group" aria-label={translate('api.codes')} ref={track}>
          {statuses.map(status => (
            <button
              key={status}
              type="button"
              className={toneOf(status)}
              aria-current={status === answer.status ? 'true' : undefined}
              data-testid={`api-status-${status}`}
              onClick={() => {
                pickStatus(status)
              }}
            >
              <Icon name={statusIcon(status)} />
              {status}
            </button>
          ))}
        </div>
        {same.length > 1 && (
          <div className="which" role="group" aria-label={means}>
            {same.map(one => (
              <button
                key={idOf(one)}
                type="button"
                aria-pressed={one === answer}
                data-testid={`api-case-${one.case}${one.about && `-${one.about}`}`}
                onClick={() => {
                  onPick(one)
                }}
              >
                <Icon name={ABOUT_ICON[one.about] ?? CASE_ICON[one.case]} />
                {one.about ? <code>{one.about}</code> : one.title}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="sides" data-tall={answer.body.trimEnd().split('\n').length > TALL || undefined}>
        <Question key={`q ${idOf(answer)}`} answer={answer} />
        <Answered key={`a ${idOf(answer)}`} answer={answer} means={means} heads={heads} />
        {children}
      </div>
    </div>
  )
}

export const CopyAddress = ({ path }: { path: string }) => {
  const { translate } = useWords()
  return <CopyButton text={location.origin + path} label={translate('api.copy')} />
}
