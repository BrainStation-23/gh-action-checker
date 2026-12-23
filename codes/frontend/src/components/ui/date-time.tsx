// One moment: a month of days beside the two dials of a clock, with the usual choices above them.
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Clock } from '@/components/ui/clock'
import { Icon } from '@/components/ui/icon'
import { MonthGrid } from '@/components/ui/month'
import { Popover } from '@/components/ui/popover'
import { addDays, addMonths, dayOf, monthOf, timeOf, today } from '@/lib/calendar'
import { useWords } from '@/lib/words'

const AHEAD = [0, 1, 3, 7] as const
const LAST_MINUTE = '23:59'

interface Props {
  label: string
  /** what the button says with nothing chosen */
  empty: string
  /** YYYY-MM-DDTHH:MM, or nothing */
  value: string
  testid: string
  onPick: (value: string) => void
}

function Pane({ label, value, testid, onPick, close }: Omit<Props, 'empty'> & { close: () => void }) {
  const { translate, away } = useWords()
  const day = dayOf(value)
  const time = timeOf(value) || LAST_MINUTE
  const [month, setMonth] = useState(monthOf(day || today()))
  const pick = (next: string) => {
    onPick(`${next}T${time}`)
    setMonth(monthOf(next))
  }
  const word = (days: number) => (days < 2 ? translate(days ? 'cal.tomorrow' : 'cal.today') : translate('cal.in', { n: days }))
  const turn = (count: number) => (
    <Button
      look="quiet"
      icon={count < 0 ? 'prev' : 'next'}
      aria-label={translate(count < 0 ? 'cal.prev' : 'cal.next')}
      data-testid={`${testid}-${count < 0 ? 'before' : 'after'}`}
      onClick={() => {
        setMonth(addMonths(month, count))
      }}
    />
  )
  return (
    <>
      <ul className="ahead">
        {AHEAD.map(days => {
          const then = addDays(today(), days)
          return (
            <li key={days}>
              <button
                type="button"
                aria-pressed={then === day}
                data-testid={`${testid}-in-${days}`}
                onClick={() => {
                  pick(then)
                }}
              >
                {word(days)}
              </button>
            </li>
          )
        })}
      </ul>
      <div className="when">
        <div className="months one">
          {turn(-1)}
          <MonthGrid
            month={month}
            first={day}
            last={day}
            onDay={pick}
            onFar={far => {
              setMonth(monthOf(far))
            }}
          />
          {turn(1)}
        </div>
        <Clock
          label={label}
          time={time}
          testid={testid}
          onPick={next => {
            onPick(`${day || today()}T${next}`)
          }}
        />
      </div>
      <footer>
        <Icon name="clock" />
        <p>{value ? away(day) : translate('cal.pick.one')}</p>
        {value && (
          <Button
            look="quiet"
            icon="undo"
            data-testid={`${testid}-clear`}
            onClick={() => {
              onPick('')
            }}
          >
            {translate('clear')}
          </Button>
        )}
        <Button look="solid" icon="s-pass" data-testid={`${testid}-done`} onClick={close}>
          {translate('cal.done')}
        </Button>
      </footer>
    </>
  )
}

export function DateTime({ empty, ...props }: Props) {
  const { clock } = useWords()
  const { label, value, testid } = props
  return (
    <Popover label={label} icon="calendar" testid={testid} set={value !== ''} className="moment-box" text={value ? clock(value) : empty}>
      {close => <Pane {...props} close={close} />}
    </Popover>
  )
}
