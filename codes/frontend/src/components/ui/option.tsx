// One value to pick, as every list of values shows it: its sign or its face, its name, whose it is and how many have it.
import { Avatar, AvatarStack, type Face } from '@/components/ui/avatar'
import { Icon } from '@/components/ui/icon'
import { Rolling } from '@/components/ui/rolling'
import { callout } from '@/lib/callout'
import type { Veil } from '@/lib/enums.generated'
import { hasAll } from '@/lib/has-all'
import { nameParts } from '@/lib/results'
import { hiddenKinds, searchable } from '@/lib/veil'
import { useWords } from '@/lib/words'

export interface Option {
  value: string
  label: string
  /** what the button shows once it is the one picked, when the whole label would be too long there */
  short?: string
  icon?: string
  /** the class that gives the icon the colour of what it stands for */
  tone?: string
  /** a person's picture in place of the icon */
  face?: Face
  /** whose it is; their names find it too */
  people?: readonly Face[]
  /** what the label tells of a person, when the text cannot say it itself */
  tells?: Veil
  /** what else tells it apart, quiet under the name */
  note?: string
  count?: number
  /** what the count counts, when that can be hidden */
  counts?: Veil
  /** the heading it stands under; options of one group come one after another */
  group?: string
}
const [NAMED, FACES] = [2, 3]

export const Mark = ({ option }: { option: Option }) => {
  if (option.face) return <Avatar {...option.face} size="sm" />
  return option.icon ? <Icon name={option.icon} {...(option.tone && { className: `st ${option.tone}` })} /> : null
}

/** The name a value goes by in every language: `react` finds React on a Bangla page too. Numbers and what tells of a person
    say nothing here. */
const keyOf = ({ value, face, tells }: Option) => (face || tells || !/^[a-z][a-z.+#-]+$/i.test(value) ? '' : value)
export function isFound(option: Option, query: string): boolean {
  const { label, note = '', people = [], tells } = option
  const hidden = hiddenKinds()
  const names = people.map(one => searchable(one.name, hidden, 'person'))
  return hasAll(query.trim(), searchable(label, hidden, tells), searchable(keyOf(option), hidden), searchable(note, hidden), ...names)
}
const nameOf = (face: Face) => nameParts(face.name).name

/** An option with its people: the ones that were typed for first, all of them in its callout. */
export function useWhose() {
  const { translate } = useWords()
  return ({ label, icon, note, people, tells }: Option, query: string) => {
    if (!people?.length) return { line: note ?? '', card: {} }
    const typed = hiddenKinds().includes('person') ? '' : query.trim()
    const names = people.map(nameOf)
    const first = typed ? names.toSorted((one, two) => Number(hasAll(typed, two)) - Number(hasAll(typed, one))) : names
    const some = `${first.slice(0, NAMED).join(', ')}${first.length > NAMED ? '…' : ''}`
    return {
      line: [some, note].filter(Boolean).join(' · '),
      card: callout({
        title: label,
        value: translate('learners.n', { n: names.length }),
        note: [names.join(', '), note].filter(Boolean).join(' · '),
        titleTells: tells,
        ...(icon && { icon }),
      }),
    }
  }
}

/** `line`: whose it is, or what else tells it apart. */
export function OptionBody({ option, line }: { option: Option; line: string }) {
  const { digits } = useWords()
  const { label, count, counts, people, tells } = option
  return (
    <>
      <Mark option={option} />
      <span>
        <span data-tells={tells}>{label}</span>
        {line && <small className="whose-line">{line}</small>}
      </span>
      {people && people.length > 0 && <AvatarStack people={people} title={label} most={FACES} />}
      {count !== undefined && (
        <small className="how-many" data-counts={counts}>
          <Rolling text={digits(count)} />
        </small>
      )}
    </>
  )
}
