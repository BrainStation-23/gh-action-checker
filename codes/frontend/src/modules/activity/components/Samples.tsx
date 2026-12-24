// Where something was found, as links into the repo: a commit, a branch, or a file at the commit that was read.
import type { Href } from '@/modules/activity/lib/props'
import { Link } from '@/lib/router'
import type { RepoActivity } from '@/lib/dto'
import type { SampleKind } from '@/lib/enums.generated'
import { endsOf } from '@/modules/activity/lib/ai'

const SHORT = 7
const AT_LINE = /^(.*):(\d+)$/
/** The address of a file, on the branch the work with AI was read from when that is not the checked commit. */
export function fileAt({ place }: Pick<RepoActivity, 'place'>, path: string, line = ''): Record<string, string> {
  return { tab: 'code', path, ...(line && { line }), ...(place.branch && { ref: place.branch }) }
}

export function Samples({
  gives,
  samples,
  repo,
  href,
}: {
  gives: SampleKind
  samples: readonly string[]
  repo: Pick<RepoActivity, 'place'>
  href: Href
}) {
  const names = endsOf(samples)
  return samples.map((sample, index) => {
    if (gives === 'commit')
      return (
        <Link key={sample} href={href({ tab: 'commits', commit: sample })}>
          <code>{sample.slice(0, SHORT)}</code>
        </Link>
      )
    if (gives === 'branch')
      return (
        <Link key={sample} href={href({ tab: 'code', ref: sample })}>
          <code data-tells="branch">{sample}</code>
        </Link>
      )
    const [, path = sample, line = ''] = AT_LINE.exec(sample) ?? []
    return (
      <Link key={sample} href={href(fileAt(repo, path, line))} data-tip={sample}>
        <code>{names[index]}</code>
      </Link>
    )
  })
}
