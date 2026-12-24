// One repo grows in front of the reader: the picture, what it says at the commit it stands on, and the player.
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { Avatar } from '@/components/ui/avatar'
import { Icon } from '@/components/ui/icon'
import { WorkTags } from '@/components/ui/work-tags'
import { calm } from '@/lib/dom'
import type { Grown, Learner } from '@/lib/dto'
import type { FileKind } from '@/lib/enums.generated'
import { moduleKeyOf, nameParts } from '@/lib/results'
import { go, Link, queryNow, withQuery } from '@/lib/router'
import { useWords } from '@/lib/words'
import { Branch } from '@/modules/growth/components/Bar'
import { CommitCard, Firsts, Numbers } from '@/modules/growth/components/Now'
import { Player } from '@/modules/growth/components/Player'
import { Tank } from '@/modules/growth/components/Tank'
import { makeFilm, type Film } from '@/modules/growth/lib/film'
import { countedOf } from '@/modules/growth/lib/checks'
import { restOf, shortSha, stepOf } from '@/modules/growth/lib/place'

interface StageProps {
  learner: Learner
  grown: Grown
  /** the commit the address asks for */
  sha: string | null
  onBranch: (name: string | null) => void
}
/** The address follows once the reader has stood still this long. */
const KEEP_MS = 500

function useFilm(grown: Grown, sha: string | null): Film {
  const rest = restOf(grown)
  const asked = stepOf(grown, sha)
  const [film] = useState(() => makeFilm(grown.steps.length, asked >= 0 ? asked : calm() ? rest : null, rest))
  return film
}

/** The commit the reader rests on is in the address; the last one that counts is what the page shows anyway. */
function useKept(grown: Grown, stepIndex: number, plays: boolean): void {
  const first = useRef(true)
  useEffect(() => {
    if (first.current || plays) {
      first.current = false
      return
    }
    const timer = window.setTimeout(() => {
      const query = queryNow()
      const sha = stepIndex === restOf(grown) ? null : shortSha(grown.steps[stepIndex]?.sha ?? '')
      if ((query.get('at') ?? null) !== sha) go(withQuery('/growth', query, { at: sha }), { replace: true, keepScroll: true })
    }, KEEP_MS)
    return () => {
      window.clearTimeout(timer)
    }
  }, [grown, stepIndex, plays])
}

export function StageHead({ learner, facts, children }: { learner: Learner; facts?: ReactNode; children?: ReactNode }) {
  const { translate } = useWords()
  const module = moduleKeyOf(learner.id)
  const toResults = (filter: Record<string, string>) => withQuery('/results', new URLSearchParams(), { module, ...filter })
  return (
    <header>
      <Avatar name={learner.name} repo={learner.repo} size="lg" />
      <div>
        <h2>{nameParts(learner.name).name}</h2>
        {facts && <p>{facts}</p>}
        <div className="whose-tags">
          <WorkTags learner={learner} linkTo={toResults} from="grow" repo />
        </div>
      </div>
      <div className="grow-tools">
        {children}
        <Link className="btn plain" href={`/learner/${learner.id}`} data-testid="grow-open">
          <Icon name="results" />
          <span>{translate('grow.open')}</span>
        </Link>
      </div>
    </header>
  )
}

export function Stage({ learner, grown, sha, onBranch }: StageProps) {
  const { translate, full, date } = useWords()
  const film = useFilm(grown, sha)
  const stepIndex = useSyncExternalStore(film.watch, film.step)
  const plays = useSyncExternalStore(film.watch, film.isPlaying)
  const [hidden, setHidden] = useState<ReadonlySet<FileKind>>(new Set())
  useKept(grown, stepIndex, plays)
  const [first, last, step] = [grown.steps[0], grown.steps.at(-1), grown.steps[stepIndex]]
  if (!first || !last || !step) return null
  const counted = countedOf(grown).length
  const late = grown.steps.length - counted
  const days = [...new Set([first.at, last.at].map(one => date(one.slice(0, 10), 'short')))]
  const flip = (kind: FileKind) => {
    const next = new Set(hidden)
    if (!next.delete(kind)) next.add(kind)
    setHidden(next)
  }
  return (
    <section className="stage grow-stage" id="growth" data-own="">
      <StageHead
        learner={learner}
        facts={
          <>
            <span>{translate('act.commits.n', { n: counted ? counted + grown.skipped : 0 })}</span>
            {late > 0 && <span>{translate('lock.later', { n: late })}</span>}
            <span>{days.length > 1 ? translate('grow.from', { a: days[0] ?? '', b: days[1] ?? '' }) : days[0]}</span>
            {grown.skipped > 0 && <span>{translate('grow.skipped', { count: full(grown.skipped) })}</span>}
            {grown.checked === null && grown.branches.some(one => one.checked) && <span>{translate('grow.other')}</span>}
          </>
        }
      >
        <Branch grown={grown} from="grow" onBranch={onBranch} />
      </StageHead>
      <Numbers step={step} hidden={hidden} onHide={flip} />
      <div className="grow-picture">
        <Tank grown={grown} film={film} stepIndex={stepIndex} hidden={hidden} />
        <Player grown={grown} film={film} stepIndex={stepIndex} />
      </div>
      <CommitCard grown={grown} step={step} href={`/learner/${learner.id}?tab=commits&commit=${step.sha}`} />
      <Firsts grown={grown} film={film} />
    </section>
  )
}
