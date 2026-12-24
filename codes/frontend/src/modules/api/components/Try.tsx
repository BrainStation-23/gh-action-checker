// Runs one address and shows what came back.
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import type { Endpoint } from '@/lib/dto'
import { answerOf, headerOf } from '@/lib/http'
import { useWords } from '@/lib/words'
import { sizeOf, statusIcon, toneOf } from '@/modules/api/lib/cases'
import { Painted } from '@/modules/api/components/Painted'

interface Reply {
  code: number
  ms: number
  bytes: number
  text: string
}
const MOST = 6000
const SAMPLE = 'learner-1'

/** JSON on lines of its own, anything else as it came. */
function readable(text: string, media: string): string {
  if (!media.includes('json') || !text) return text
  return JSON.stringify(JSON.parse(text), null, 2)
}

async function ask(url: string): Promise<Reply> {
  const start = performance.now()
  const answer = await answerOf(url)
  if (!answer) throw new Error('no answer')
  const text = answer.data
  const media = headerOf(answer, 'Content-Type') ?? ''
  return { code: answer.status, ms: Math.round(performance.now() - start), bytes: new Blob([text]).size, text: readable(text, media) }
}

export function Try({ endpoint }: { endpoint: Endpoint }) {
  const { translate, num } = useWords()
  const example = endpoint.example ?? endpoint.cases[0]?.asked.path ?? endpoint.path
  const [url, setUrl] = useState(example)
  const [reply, setReply] = useState<Reply | 'none' | 'busy' | null>(null)
  if (endpoint.method !== 'GET')
    return (
      <p className="no-try">
        <Icon name="shield" />
        {translate('api.try.post')}
      </p>
    )
  const run = () => {
    setReply('busy')
    ask(url.startsWith('/api/') ? url : example)
      .then(setReply)
      .catch(() => {
        setReply('none')
      })
  }
  return (
    <div className="try-out">
      <form
        onSubmit={event => {
          event.preventDefault()
          run()
        }}
      >
        <label className="field">
          <Icon name="link" />
          <input
            aria-label={translate('api.try')}
            value={url}
            spellCheck={false}
            data-testid={`api-address-${endpoint.key}`}
            onChange={event => {
              setUrl(event.target.value)
            }}
          />
        </label>
        <Button look="solid" icon="play" disabled={reply === 'busy'} data-testid={`api-run-${endpoint.key}`} type="submit">
          {translate(reply === 'busy' ? 'api.running' : 'api.run')}
        </Button>
      </form>
      {url.includes(SAMPLE) && <small>{translate('api.try.own')}</small>}
      <div aria-live="polite">
        {reply === 'none' && <p className="no-try">{translate('api.none')}</p>}
        {reply && typeof reply === 'object' && (
          <>
            <p className={`reply-line ${toneOf(reply.code)}`}>
              <span className="chip">
                <Icon name={statusIcon(reply.code)} />
                {reply.code}
              </span>
              <span>{num(reply.ms)} ms</span>
              <span>{sizeOf(reply.bytes, num)}</span>
            </p>
            {reply.text && (
              <Painted
                text={reply.text.slice(0, MOST)}
                grammar={/^[[{]/.test(reply.text) ? 'json' : ''}
                label={translate('api.copy.answer')}
              />
            )}
            {reply.text.length > MOST && <small>{translate('api.cut', { n: MOST })}</small>}
          </>
        )}
      </div>
    </div>
  )
}
