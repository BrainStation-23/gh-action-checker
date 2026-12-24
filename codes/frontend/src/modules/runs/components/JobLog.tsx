// What a job printed, with its seconds, searchable. While the job goes on the newest line stays in view when asked to.
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { LoneBone } from '@/components/ui/bones'
import { Button, CopyButton } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Refusal } from '@/components/ui/refusal'
import { Segments } from '@/components/ui/segments'
import type { LogMark } from '@/lib/enums.generated'
import { measured } from '@/lib/measured'
import { useJobLog } from '@/lib/runs'
import { searchable } from '@/lib/veil'
import { useWords } from '@/lib/words'

type Line = readonly [second: number | null, mark: LogMark, text: string]
const CHUNK = 200
const LOUD: ReadonlySet<LogMark> = new Set(['error', 'warning', 'notice'])

function Rows({ lines, follows }: { lines: readonly (readonly [number, Line])[]; follows: boolean }) {
  const { translate } = useWords()
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (follows) end.current?.scrollIntoView({ block: 'nearest' })
  }, [follows, lines.length])
  const chunks = Array.from({ length: Math.ceil(lines.length / CHUNK) }, (_, index) => index * CHUNK)
  return (
    <div className="log" tabIndex={0} role="region" aria-label={translate('log.title')}>
      {chunks.map(from => {
        const part = lines.slice(from, from + CHUNK)
        return (
          <div key={from} className="chunk" {...measured({ rows: part.length })}>
            {part.map(([number, [second, mark, text]]) => (
              <div key={number} className="log-line" data-mark={mark === 'plain' ? undefined : mark}>
                <span aria-hidden="true">{number}</span>
                <span>{second}</span>
                <code>{text || ' '}</code>
              </div>
            ))}
          </div>
        )
      })}
      <div ref={end} />
    </div>
  )
}

const refusalKey = (says: string, moving: boolean) => (says === 'missing' && moving ? 'soon' : says)

export function JobLogView({ id, job, moving, page }: { id: string; job: number; moving: boolean; page: string }) {
  const { translate, digits } = useWords()
  const log = useJobLog(id, job, moving)
  const [text, setText] = useState('')
  const [show, setShow] = useState<'all' | 'loud'>('all')
  const [follows, setFollows] = useState(moving)
  const find = useDeferredValue(text.trim().toLowerCase())
  const { data } = log
  const lines = useMemo(() => {
    const every = (data?.lines ?? []).map((line, index) => [index + 1, line] as const)
    return every.filter(
      ([, [, mark, said]]) => (show === 'all' || LOUD.has(mark)) && (!find || (said.toLowerCase().includes(find) && searchable(said))),
    )
  }, [data, find, show])
  if (!data && log.error) throw log.error
  if (!data) return <LoneBone className="log-wait" says={translate('log.wait')} />
  if (!data.lines?.length) {
    const says = refusalKey(data.says, moving)
    return (
      <Refusal
        says={data.says}
        title={translate(`log.none.${says}`)}
        why={translate(`log.none.${says}.text`)}
        page={page}
        busy={log.asking}
        testid="run-log-again"
        onAgain={log.again}
      />
    )
  }
  return (
    <>
      <div className="log-tools">
        <label className="field">
          <Icon name="search" />
          <input
            type="search"
            data-find
            data-testid="run-log-find"
            placeholder={translate('log.find')}
            aria-label={translate('log.find')}
            autoComplete="off"
            spellCheck={false}
            value={text}
            onChange={event => {
              setText(event.target.value)
            }}
          />
        </label>
        <Segments
          label={translate('show')}
          testid="run-log-show"
          value={show}
          onPick={setShow}
          options={[
            { value: 'all', label: translate('log.all'), icon: 'terminal' },
            { value: 'loud', label: translate('log.loud'), icon: 's-missing' },
          ]}
        />
        {moving && (
          <Button
            icon="down"
            aria-pressed={follows}
            data-testid="run-log-follow"
            onClick={() => {
              setFollows(!follows)
            }}
          >
            {translate('log.follow')}
          </Button>
        )}
        <small role="status">{translate('log.count', { a: digits(lines.length), b: digits(data.lines.length) })}</small>
        <CopyButton label={translate('log.copy')} text={lines.map(([, [, , said]]) => said).join('\n')} />
      </div>
      {lines.length ? <Rows lines={lines} follows={follows && moving} /> : <p className="note">{translate('log.nothing')}</p>}
      {data.cut && <p className="note">{translate('log.cut')}</p>}
    </>
  )
}
