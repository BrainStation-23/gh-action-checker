// Which module a page shows, and the way to another one. Every page that has the choice asks here.
import { go, useRoute, withQuery } from '@/lib/router'

interface Kept {
  key: string
  active: boolean
  learners?: readonly { id: string }[]
}
/** The module in the address, the one of the learner there, the one running now, or else the first. */
export function moduleOf<One extends Kept>(modules: readonly One[], query: URLSearchParams): One | undefined {
  const [key, id] = [query.get('module'), query.get('learner')]
  return (
    modules.find(one => one.key === key) ??
    (id ? modules.find(one => one.learners?.some(learner => learner.id === id)) : undefined) ??
    modules.find(one => one.active) ??
    modules[0]
  )
}

interface Way {
  /** what belongs to the old module and leaves the address with it */
  without?: Readonly<Record<string, null>>
  replace?: boolean
  glide?: boolean
}
/** The module on screen, and what opens another one here with the rest of the address kept. */
export function useModule<One extends Kept>(
  modules: readonly One[],
  { without = {}, replace = false, glide = false }: Way = {},
): [module: One | undefined, choose: (key: string) => void] {
  const { path, query } = useRoute()
  const choose = (key: string) => {
    go(withQuery(path, query, { ...without, module: key }), { replace, keepScroll: true, glide })
  }
  return [moduleOf(modules, query), choose]
}
