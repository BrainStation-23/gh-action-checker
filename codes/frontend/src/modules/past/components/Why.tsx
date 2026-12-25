// One check opened: everything known to have changed since the one before, and which items moved.
import { Icon } from '@/components/ui/icon'
import { Reasons } from '@/components/ui/reasons'
import type { Shift, ShiftItem } from '@/lib/dto'
import { linkTo } from '@/lib/host'
import { itemIcon } from '@/lib/results'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { Step } from '@/modules/past/components/Move'
import { CAUSE_HUE, CAUSE_ICON, knownOf } from '@/modules/past/lib/causes'

const SHORT = 7
const SIDES = ['before', 'after'] as const

function Commits({ learner, commits }: { learner: string; commits: Shift['commits'] }) {
  const { translate } = useWords()
  const [before, after] = commits
  if (!before || !after || before === after) return null
  return (
    <span className="why-commits">
      {commits.map((sha, place) => (
        <Link key={sha} href={`/learner/${learner}?tab=commits&commit=${sha}`} data-testid={`why-commit-${SIDES[place] ?? ''}`}>
          <small>{translate(`why.${SIDES[place] ?? 'after'}`)}</small>
          <code data-tells="commit">{sha.slice(0, SHORT)}</code>
        </Link>
      ))}
    </span>
  )
}

function Item({ item }: { item: ShiftItem }) {
  const { translate, num, site } = useWords()
  const { earned, marks, status, detail } = item
  const [was, now] = detail
  const head = (
    <>
      <Icon name={itemIcon(site, item.key)} />
      <b>{item.title}</b>
      <span className="why-marks">
        {SIDES.map((side, place) => (
          <span key={side} className={status[place]}>
            <span className="sr">{translate(`why.${side}`)}</span>
            {num(earned[place] ?? 0)}
            <small>/{num(marks[place] ?? 0)}</small>
          </span>
        ))}
      </span>
      <Step step={item.points} />
    </>
  )
  if (was === now)
    return (
      <li>
        <div className="why-item">{head}</div>
      </li>
    )
  return (
    <li>
      <details>
        <summary className="why-item" data-testid={`why-item-${item.key}`}>
          {head}
          <Icon name="chevron" className="caret" />
        </summary>
        <dl>
          {SIDES.map((side, place) => (
            <div key={side}>
              <dt>{translate(`why.${side}`)}</dt>
              <dd>{detail[place] ? <Reasons detail={detail[place]} /> : '–'}</dd>
            </div>
          ))}
        </dl>
      </details>
    </li>
  )
}

function Checker({ shift }: { shift: Shift }) {
  const { translate, site, clock } = useWords()
  if (!shift.checker.length) return null
  return (
    <section>
      <h4>{translate('why.checker.what')}</h4>
      <ul className="why-checker">
        {shift.checker.map(({ id, made, said }) => (
          <li key={id}>
            <a href={linkTo(site.host, 'commit', site.repo, id)} target="_blank" rel="noreferrer" data-testid="why-checker">
              <Icon name="commit" />
              <span lang="en">{said}</span>
              <small>{clock(made)}</small>
            </a>
          </li>
        ))}
      </ul>
      {shift.more > 0 && <p className="note">{translate('why.checker.more', { n: shift.more })}</p>}
    </section>
  )
}

export function Why({ learner, shift }: { learner: string; shift: Shift }) {
  const { translate } = useWords()
  const causes = knownOf(shift.causes)
  return (
    <div className="why-open">
      <ul className="why-says">
        {causes.map(cause => (
          <li key={cause} className={CAUSE_HUE[cause]}>
            <Icon name={CAUSE_ICON[cause]} />
            <p>
              {translate(`why.says.${cause}`)}
              {(cause === 'push' || cause === 'place') && <Commits learner={learner} commits={shift.commits} />}
            </p>
          </li>
        ))}
      </ul>
      {causes.length > 1 && <p className="note">{translate('why.several')}</p>}
      {shift.before !== null && (
        <section>
          <h4>
            {translate('why.items')} <small>{translate('why.items.text')}</small>
          </h4>
          {shift.items.length ? (
            <ul className="why-items">
              {shift.items.map(item => (
                <Item key={item.key} item={item} />
              ))}
            </ul>
          ) : (
            <p className="note">{translate('why.items.none')}</p>
          )}
        </section>
      )}
      <Checker shift={shift} />
      {shift.run && (
        <a className="btn plain" href={shift.run} target="_blank" rel="noreferrer" data-testid="why-run">
          <Icon name="play" />
          <span>{translate('why.run')}</span>
        </a>
      )}
    </div>
  )
}
