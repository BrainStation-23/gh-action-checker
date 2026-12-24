// What is asked for now, a pill for each filter: a press opens it, turns it round or takes it away.
import { Avatar } from '@/components/ui/avatar'
import { Icon } from '@/components/ui/icon'
import type { Option } from '@/components/ui/option'
import { callout } from '@/lib/callout'
import { isScale, isSet, sided, turned, type ChoiceField, type Field, type ScaleField } from '@/lib/filters'
import { useWords } from '@/lib/words'

interface PillsProps {
  fields: readonly Field[]
  from: string
  onOpen: (key: string) => void
  onSet: (key: string, values: string[]) => void
  /** the button that was pressed goes away with its pill */
  onGone: () => void
}
/** So many values are named, the rest are a number. */
const NAMED = 2

const Away = ({ label, testid, onAway }: { label: string; testid: string; onAway: () => void }) => {
  const { translate } = useWords()
  return (
    <button type="button" aria-label={translate('select.unset', { name: label })} data-testid={testid} onClick={onAway}>
      <Icon name="close" />
    </button>
  )
}

function ScalePill({ field, from, onOpen, onGone }: { field: ScaleField } & Pick<PillsProps, 'from' | 'onOpen' | 'onGone'>) {
  return (
    <li className="asked-pill">
      <button
        type="button"
        data-testid={`${from}-pill-${field.key}`}
        onClick={() => {
          onOpen(field.key)
        }}
      >
        <Icon name={field.icon} />
        <span>{field.label}</span>
        <b>{field.said}</b>
      </button>
      <Away
        label={field.label}
        testid={`${from}-pill-${field.key}-away`}
        onAway={() => {
          onGone()
          field.onClear()
        }}
      />
    </li>
  )
}

const nameOf = (option: Option | undefined, value: string) => option?.short ?? option?.label ?? value

function ChoicePill({ field, out, from, onOpen, onSet, onGone }: { field: ChoiceField; out: boolean } & Omit<PillsProps, 'fields'>) {
  const { translate, digits } = useWords()
  const { key, label, icon, options, picked } = field
  const values = sided(picked, out)
  if (!values.length) return null
  const chosen = values.map(value => ({ value, option: options.find(option => option.value === value) }))
  const [only] = chosen
  const face = chosen.length === 1 ? only?.option?.face : undefined
  const names = chosen.map(({ value, option }) => option?.label ?? value)
  const testid = `${from}-pill-${key}${out ? '-out' : ''}`
  return (
    <li className="asked-pill" data-out={out || undefined}>
      <button
        type="button"
        data-testid={testid}
        onClick={() => {
          onOpen(key)
        }}
        {...callout({
          title: label,
          note: out ? translate('filter.but', { values: names.join(', ') }) : names.join(', '),
          ...(only?.option?.tells && { noteTells: only.option.tells }),
        })}
      >
        {face ? <Avatar {...face} size="sm" /> : <Icon name={icon} />}
        <span>{label}</span>
        {out && <em>{translate('filter.not')}</em>}
        <b>
          {chosen.slice(0, NAMED).map(({ value, option }) => (
            <span key={value} data-tells={option?.tells}>
              {nameOf(option, value)}
            </span>
          ))}
        </b>
        {chosen.length > NAMED && <small>+{digits(chosen.length - NAMED)}</small>}
      </button>
      <button
        type="button"
        aria-label={translate(out ? 'filter.turn.in' : 'filter.turn.out')}
        data-testid={`${testid}-turn`}
        onClick={() => {
          onGone()
          onSet(key, turned(picked, out))
        }}
        {...callout({ title: translate(out ? 'filter.turn.in' : 'filter.turn.out') })}
      >
        <Icon name={out ? 'eye' : 'leave'} />
      </button>
      <Away
        label={label}
        testid={`${testid}-away`}
        onAway={() => {
          onGone()
          const others = new Set(values.map(value => (out ? `-${value}` : value)))
          onSet(
            key,
            picked.filter(value => !others.has(value)),
          )
        }}
      />
    </li>
  )
}

export function FilterPills({ fields, ...rest }: PillsProps) {
  const { translate } = useWords()
  return (
    <ul className="asked-pills" aria-label={translate('filter.now')}>
      {fields
        .filter(isSet)
        .flatMap(field =>
          isScale(field)
            ? [<ScalePill key={field.key} field={field} {...rest} />]
            : [false, true].map(out => <ChoicePill key={`${field.key}/${String(out)}`} field={field} out={out} {...rest} />),
        )}
    </ul>
  )
}
