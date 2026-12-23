// The chosen address: what it is for, a way to run it, its answers, its edges and what it takes.
import { Icon } from '@/components/ui/icon'
import { scrollTo } from '@/lib/dom'
import type { ApiAnswer, Endpoint, EndpointParam } from '@/lib/dto'
import { go, Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { CopyAddress, Exchange } from '@/modules/api/components/Exchange'
import { Method, Path } from '@/modules/api/components/Path'
import { Try } from '@/modules/api/components/Try'
import { CASE_ICON, edgesOf, idOf, toneOf } from '@/modules/api/lib/cases'

function Param({ param }: { param: EndpointParam }) {
  const { translate, digits } = useWords()
  return (
    <li>
      <p>
        <code>{param.name}</code>
        {param.needed && <span className="chip tone-blue">{translate('api.needed')}</span>}
        <small>{translate(`api.at.${param.place}`)}</small>
      </p>
      <div>
        {param.text}
        {param.values.length > 0 && (
          <span className="takes">
            {param.values.map(value => (
              <code key={value} data-usual={value === param.usual || undefined}>
                {value}
              </code>
            ))}
          </span>
        )}
      </div>
      {param.usual !== null && !param.values.length && (
        <span className="usual">
          {translate('api.usual')} <code>{digits(String(param.usual))}</code>
        </span>
      )}
    </li>
  )
}

function Edges({ edges, open, onPick }: { edges: ApiAnswer[]; open: string; onPick: (answer: ApiAnswer) => void }) {
  const { translate } = useWords()
  return (
    <section className="edge-cases">
      <h3>
        <Icon name="flag" />
        {translate('api.edges')}
      </h3>
      <ul className="edges">
        {edges.map(one => (
          <li key={idOf(one)} className={toneOf(one.status)}>
            <button
              type="button"
              aria-pressed={idOf(one) === open}
              data-testid={`api-edge-${one.case}`}
              onClick={() => {
                onPick(one)
                scrollTo('api-exchange')
              }}
            >
              <span className="disc">
                <Icon name={CASE_ICON[one.case]} />
              </span>
              <b>{one.title}</b>
              <small>{one.when}</small>
              <span className="chip">{one.status}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

interface Props {
  endpoint: Endpoint
  /** the id of the answer in the address, or empty for the first one */
  says: string
  heads: Readonly<Record<string, string>>
}
export function One({ endpoint, says, heads }: Props) {
  const { translate } = useWords()
  const answer = endpoint.cases.find(one => idOf(one) === says) ?? endpoint.cases[0]
  const pick = (next: ApiAnswer) => {
    go(`/endpoints?at=${endpoint.key}&says=${idOf(next)}`, { replace: true })
  }
  return (
    <article className="one-address" key={endpoint.key}>
      <Link className="btn plain to-all" href="/endpoints" data-testid="api-all">
        <Icon name="prev" />
        <span>{translate('api.all')}</span>
      </Link>
      <header>
        <p>
          <Method name={endpoint.method} />
          <Path path={endpoint.path} />
          <CopyAddress path={endpoint.example ?? endpoint.path} />
        </p>
        <h2>{endpoint.title}</h2>
        <p>{endpoint.text}</p>
      </header>
      <Try key={endpoint.key} endpoint={endpoint} />
      {answer && (
        <Exchange endpoint={endpoint} answer={answer} heads={heads} onPick={pick}>
          <Edges edges={edgesOf(endpoint)} open={idOf(answer)} onPick={pick} />
        </Exchange>
      )}
      {endpoint.params.length > 0 && (
        <section>
          <h3>
            <Icon name="sliders" />
            {translate('api.params')}
          </h3>
          <ul className="takes-list">
            {endpoint.params.map(param => (
              <Param key={param.name} param={param} />
            ))}
          </ul>
        </section>
      )}
    </article>
  )
}
