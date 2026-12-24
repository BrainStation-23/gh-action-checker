// The AI tools and models a repo is worked on with, as logos. The callout of each says by what it is known.
import { TechIcons } from '@/components/ui/tech-icons'
import type { Learner, Module } from '@/lib/dto'
import { groupBy } from '@/lib/group'
import { useWords } from '@/lib/words'

export function AiMarks({ module, learner }: { module: Pick<Module, 'tools' | 'models'>; learner: Learner }) {
  const { translate, list } = useWords()
  const { uses, proofs = {} } = learner
  if (!uses) return null
  const { tools = [], models = {} } = module
  const told = (words: string, key: string) => {
    const proof = proofs[key]
    return proof ? translate(`${words}.${proof.kind}.n`, { n: proof.count }) : ''
  }
  const marks = [
    ...tools
      .filter(({ key }) => uses.assistant.includes(key))
      .map(({ key, name, icon }) => ({ key, name, icon, note: told('act.proof', key) })),
    ...[...groupBy(uses.model, name => models[name]?.name ?? name)].map(([maker, names]) => ({
      key: maker,
      name: list(names),
      icon: models[names[0] ?? '']?.icon ?? 'chip',
      note: [maker, ...names.map(name => `${name}: ${told('ai.source', name)}`)].join('\n'),
    })),
  ]
  return <TechIcons marks={marks} />
}
