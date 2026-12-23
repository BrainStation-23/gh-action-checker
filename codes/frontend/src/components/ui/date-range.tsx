// A range of days and times: quick ones, typed ends, and two months where each day shows how much it holds.
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Clock } from '@/components/ui/clock'
import { MonthGrid } from '@/components/ui/month'
import { Popover } from '@/components/ui/popover'
import { addDays, addMonths, dayOf, monthOf, timeOf, today } from '@/lib/calendar'
import { useWords } from '@/lib/words'

export interface Range {
  from: string
  to: string
}
interface Props {
  range: Range
  /** how much each day holds */
  counts: ReadonlyMap<string, number>
  onPick: (range: Range) => void
  testid: string
}

/** So many days up to today. A day, a week and a month have the signs the reports give them where rows are added up. */
const QUICK = [
  { count: 1, icon: 'sun' },
  { count: 7, icon: 'range' },
  { count: 14, icon: 'columns' },
  { count: 30, icon: 'calendar' },
] as const
/** The column of quick ranges is narrow: the words of one stay on one line beside their icon. */
const unbroken = (text: string) => text.replaceAll(' ', '\u00a0')
const [DAWN, NIGHT] = ['T00:00', 'T23:59']
const whole = (from: string, to: string): Range => ({ from: from && from + DAWN, to: to && to + NIGHT })
const ordered = ({ from, to }: Range): Range => (from && to && from > to ? { from: to, to: from } : { from, to })

function Pane({ range, counts, onPick, testid, close }: Props & { close: () => void }) {
  const { translate, date } = useWords()
  const [draft, setDraft] = useState(range)
  const [ends, setEnds] = useState(false)
  const newest = [...counts.keys()].at(-1) ?? today()
  const [month, setMonth] = useState(addMonths(monthOf(dayOf(range.to) || newest), -1))
  const choose = (next: Range) => {
    onPick(ordered(next))
    close()
  }
  const day = (picked: string) => {
    const next = ends ? ordered({ from: draft.from, to: picked + NIGHT }) : whole(picked, picked)
    setDraft(whole(dayOf(next.from), dayOf(next.to)))
    setEnds(!ends)
  }
  return (
    <>
      <ul className="quick">
        {QUICK.map(({ count, icon }) => (
          <li key={count}>
            <button
              type="button"
              className="with-icon"
              data-testid={`${testid}-last-${count}`}
              onClick={() => {
                choose(whole(addDays(today(), 1 - count), today()))
              }}
            >
              <Icon name={icon} />
              {unbroken(count === 1 ? translate('cal.today') : translate('cal.last', { n: count }))}
            </button>
          </li>
        ))}
        <li>
          <button
            type="button"
            className="with-icon"
            data-testid={`${testid}-all`}
            onClick={() => {
              choose({ from: '', to: '' })
            }}
          >
            <Icon name="infinity" />
            {unbroken(translate('cal.all'))}
          </button>
        </li>
      </ul>
      <div className="pane">
        <div className="ends">
          {(['from', 'to'] as const).map(end => (
            <div key={end} className="day-end" data-next={(end === 'to') === ends || undefined}>
              <p>
                {translate(`cal.${end}`)}
                <b>{draft[end] ? date(dayOf(draft[end]), 'short') : '–'}</b>
              </p>
              <Clock
                label={translate(`cal.${end}`)}
                time={timeOf(draft[end])}
                disabled={!draft[end]}
                testid={`${testid}-${end}`}
                onPick={time => {
                  setDraft({ ...draft, [end]: `${dayOf(draft[end])}T${time}` })
                }}
              />
            </div>
          ))}
        </div>
        <div className="months">
          <Button
            look="quiet"
            icon="prev"
            aria-label={translate('cal.prev')}
            onClick={() => {
              setMonth(addMonths(month, -1))
            }}
          />
          {[month, addMonths(month, 1)].map(one => (
            <MonthGrid
              key={one}
              month={one}
              first={dayOf(draft.from)}
              last={dayOf(draft.to || draft.from)}
              counts={counts}
              onDay={day}
              onFar={far => {
                /* always into the second month, the one a narrow window shows */
                setMonth(addMonths(monthOf(far), -1))
              }}
            />
          ))}
          <Button
            look="quiet"
            icon="next"
            aria-label={translate('cal.next')}
            onClick={() => {
              setMonth(addMonths(month, 1))
            }}
          />
        </div>
        <footer>
          <Icon name="info" />
          <p>{translate(ends ? 'cal.pick.end' : 'cal.pick.start')}</p>
          <Button
            look="solid"
            icon="s-pass"
            data-testid={`${testid}-apply`}
            disabled={!draft.from && !draft.to}
            onClick={() => {
              choose(draft)
            }}
          >
            {translate('cal.apply')}
          </Button>
        </footer>
      </div>
    </>
  )
}

export function DateRange(props: Props) {
  const { translate, date } = useWords()
  const { from, to } = props.range
  const [first, last] = [dayOf(from), dayOf(to)]
  const said = [first, last === first ? '' : last].filter(Boolean).map(day => date(day, 'short'))
  return (
    <Popover
      label={translate('rep.range')}
      icon="calendar"
      testid={props.testid}
      set={said.length > 0}
      className="range-box"
      {...(said.length ? { text: said.join(' – ') } : {})}
    >
      {close => <Pane {...props} close={close} />}
    </Popover>
  )
}
