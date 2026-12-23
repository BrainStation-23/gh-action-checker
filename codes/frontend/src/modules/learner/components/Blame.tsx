// A file with the commit that last changed each run of lines beside it.
import { useMemo } from 'react'
import { CodeShape } from '@/components/shapes/tabs'
import { callout } from '@/lib/callout'
import { paintText } from '@/lib/highlight'
import type { DeepLook } from '@/lib/host'
import { Link } from '@/lib/router'
import { useWords } from '@/lib/words'
import { Loaded, useAsked, type TabProps } from '@/modules/learner/components/kit'

const HUES = 6

export function BlameView({
  learner,
  deep,
  reference,
  path,
  text,
  grammar,
  href,
}: Pick<TabProps, 'learner' | 'href'> & { deep: DeepLook; reference: string; path: string; text: string; grammar: string }) {
  const { t, ago, when } = useWords()
  const asked = useAsked(`${reference}:${path}`, () => deep.blame(reference, path))
  const lines = useMemo(() => paintText(text.replace(/\r\n?/g, '\n').replace(/\n$/, ''), grammar), [text, grammar])
  return (
    <Loaded asked={asked} repo={learner.repo} wait={<CodeShape count={16} />}>
      {({ runs, commits }) => {
        const names = [...new Set(Object.values(commits).map(one => one.name))]
        return (
          <div className="blame" tabIndex={0} role="region" aria-label={t('code.blame')}>
            {runs.map(([sha, from, count]) => {
              const commit = commits[sha]
              const at = commit ? new Date(commit.at * 1000).toISOString() : ''
              const who = commit?.name ?? ''
              return (
                <div key={from} className="owned" style={{ '--b': `var(--chart-${(names.indexOf(who) % HUES) + 1})` }}>
                  <Link
                    href={href({ tab: 'commits', commit: sha })}
                    {...callout({ title: commit?.title ?? sha.slice(0, 7), value: who, note: at && when(at) })}
                  >
                    <b>{who}</b>
                    <small>{at && ago(at)}</small>
                  </Link>
                  <div className="code">
                    {lines.slice(from - 1, from - 1 + count).map((pieces, place) => (
                      <div key={place} className="ln" data-n={from + place}>
                        {pieces.length
                          ? pieces.map(([kind, part], index) => (
                              <span key={index} className={kind && `x-${kind}`}>
                                {part}
                              </span>
                            ))
                          : '\n'}
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        )
      }}
    </Loaded>
  )
}
