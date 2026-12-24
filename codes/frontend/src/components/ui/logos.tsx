// Everything one repo is built with, as a line of logos.
import { TechIcons } from '@/components/ui/tech-icons'
import type { Learner } from '@/lib/dto'
import type { TechKind } from '@/lib/enums.generated'
import { builtKeys, proofOf, techGroups, type TechLook } from '@/lib/tech'
import { useWords } from '@/lib/words'

const PART: TechKind = 'library'

/** What it stands on comes first, then the libraries in it, and last what says little: a package manager, or a database of the tests. */
function placeOf(learner: Learner, { key, kind, late }: TechLook): number {
  if (late || proofOf(learner, key)?.tests) return 2
  return kind === PART ? 1 : 0
}

export function Logos({ learner, most }: { learner: Learner; most: number }) {
  const { site } = useWords()
  const marks = techGroups(site, builtKeys(learner))
    .flatMap(group => group.list)
    .sort((one, two) => placeOf(learner, one) - placeOf(learner, two))
    .map(({ key, name, icon }) => {
      const folders = learner.stacks.filter(part => part.stack === key).map(part => part.path)
      const where = (proofOf(learner, key)?.files ?? folders).filter(path => path !== '.')
      return { key, name, icon, note: where.join('\n') }
    })
  return <TechIcons marks={marks} most={most} />
}
