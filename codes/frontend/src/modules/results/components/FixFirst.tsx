// What to mend first: the items that lost the most marks. Each leads to its row below.
import { calm } from '@/lib/dom'
import type { Learner, Module } from '@/lib/dto'
import { itemIcon, lostOf, reasonsOf, toFix } from '@/lib/results'
import { useWords } from '@/lib/words'
import { Icon } from '@/components/ui/icon'
import { Meter } from '@/components/ui/feedback'

export function FixFirst({ module, learner }: { module: Module; learner: Learner }) {
  const { translate, num, site } = useWords()
  const list = toFix(module, learner)
  const lead = list[0]
  if (!lead) return null
  const lost = list.reduce((sum, { mark }) => sum + lostOf(mark), 0)
  const jump = (key: string) => {
    const row = document.getElementById(`mark-${key}`)
    row?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'center' })
    row?.animate([{ background: 'var(--accent-soft)' }, { background: 'transparent' }], { duration: 1200 })
  }
  return (
    <section>
      <h3>
        <span className="with-icon">
          <Icon name="target" />
          {translate('report.fix')}
        </span>
        <small>{translate('winback', { n: lost })}</small>
      </h3>
      <ol className="fixes">
        {list.map(({ item, mark }) => (
          <li key={item.key}>
            <button
              type="button"
              className={mark.status}
              data-testid={`report-fix-${item.key}`}
              onClick={() => {
                jump(item.key)
              }}
            >
              <span>
                <b>
                  <Icon name={itemIcon(site, item.key)} />
                  {item.title}
                </b>
                <small>{reasonsOf(mark.detail)[0]}</small>
              </span>
              <Meter share={lostOf(mark) / lostOf(lead.mark)} tone={mark.status} />
              <em>−{num(lostOf(mark))}</em>
            </button>
          </li>
        ))}
      </ol>
    </section>
  )
}
