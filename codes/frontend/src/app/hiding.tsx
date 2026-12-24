// The sign that something is hidden: which kinds, and what is closed because of it. It changes with the settings and opens them.
import { useEffect, useRef } from 'react'
import { Icon } from '@/components/ui/icon'
import { callout } from '@/lib/callout'
import { settingsDoor } from '@/lib/doors'
import { VEIL_ICON } from '@/lib/enums'
import { move } from '@/lib/moves'
import { useHiddenKinds } from '@/lib/veil'
import { useWords } from '@/lib/words'

export function Hiding() {
  const { translate, list, digits } = useWords()
  const kinds = useHiddenKinds()
  const sign = useRef<HTMLButtonElement>(null)
  const seen = useRef(kinds)
  useEffect(() => {
    if (seen.current !== kinds && sign.current) move(sign.current, 'settle')
    seen.current = kinds
  }, [kinds])
  if (!kinds.length) return null
  const marks = kinds.map(kind => ({ name: translate(`names.${kind}`), icon: VEIL_ICON[kind] }))
  const closed = [kinds.includes('person') ? translate('names.hint.search') : '', translate('names.hint.file'), translate('names.hint.do')]
  return (
    <button
      ref={sign}
      type="button"
      className="hiding"
      aria-label={`${translate('names.hint')}: ${list(marks.map(({ name }) => name))}`}
      data-testid="hiding"
      onClick={settingsDoor.tell}
      {...callout({ title: translate('names.hint'), icon: 'eye-off', marks, note: closed.filter(Boolean).join(' ') })}
    >
      <Icon name="eye-off" />
      <span>{translate('names.hint')}</span>
      <span className="hiding-kinds">
        {marks.map(({ icon }) => (
          <Icon key={icon} name={icon} />
        ))}
        <b>{digits(marks.length)}</b>
      </span>
    </button>
  )
}
