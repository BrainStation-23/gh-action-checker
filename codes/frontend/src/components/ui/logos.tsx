// Everything one repo is built with, as a line of logos.
import { TechIcons } from '@/components/ui/tech-icons'
import type { Learner } from '@/lib/dto'
import type { TechKind } from '@/lib/enums.generated'
import { builtKeys, proofOf, techGroups } from '@/lib/tech'
import { useWords } from '@/lib/words'

/** What it stands on comes first; the libraries put into it are the last to find room. */
const PART: TechKind = 'library'

export function Logos({ learner, most }: { learner: Learner; most: number }) {
  const { site } = useWords()
  const groups = techGroups(site, builtKeys(learner))
  const [parts, stands] = [groups.filter(({ kind }) => kind === PART), groups.filter(({ kind }) => kind !== PART)]
  const marks = [...stands, ...parts]
    .flatMap(group => group.list)
    .map(({ key, name, icon }) => {
      const folders = learner.stacks.filter(part => part.stack === key).map(part => part.path)
      const where = (proofOf(learner, key)?.files ?? folders).filter(path => path !== '.')
      return { key, name, icon, note: where.join('\n') }
    })
  return <TechIcons marks={marks} most={most} />
}
