// The loading shapes of what stands around a page: the bar over it, the steps that lead to it, and a phone's tabs.
import { Named } from '@/components/shapes/parts'
import { Bone, Ink, Pill, Say, type Size } from '@/components/ui/bones'
import { Mark } from '@/components/ui/icon'
import { DIGEST_NAME } from '@/lib/enums.generated'

/** The places of the bar and how long their names are; every page that explains the site belongs to the last one. */
const PLACES: readonly (readonly [page: string, name: Size, onPhone?: Size])[] = [
  ['', [4, 3], [4, 3]],
  ['results', [7, 5], [7, 5]],
  ['activity', [8, 9], [3, 4]],
  ['runs', [4, 3], [4, 3]],
  ['growth', [6, 8]],
  ['reports', [7, 7]],
  ['help', [4, 6], [4, 4]],
]
/** The steps over a page: how long the name of each is. */
const STEPS: Readonly<Record<string, readonly Size[]>> = {
  '': [],
  learner: [[4, 3], [7, 5], [9, 11], 14],
  results: [
    [4, 3],
    [7, 5],
  ],
  activity: [
    [4, 3],
    [8, 9],
  ],
  runs: [
    [4, 3],
    [4, 3],
  ],
  run: [[4, 3], [4, 3], 13],
  growth: [[4, 3], [6, 8], [9, 9], 16],
  reports: [
    [4, 3],
    [7, 7],
    [8, 10],
  ],
  digest: [
    [4, 3],
    [7, 7],
    [17, 20],
  ],
}
const HELP: readonly Size[] = [
  [4, 3],
  [4, 6],
  [8, 9],
]

const DIGESTS: ReadonlySet<string> = new Set(DIGEST_NAME)
/** The page an address leads to; a run opened from the list and a drawn report have shapes of their own. */
export function pageOf(path: string): string {
  const [, page = '', ...rest] = path.split('/')
  if (page === 'reports' && DIGESTS.has(rest[0] ?? '')) return 'digest'
  return page === 'runs' && rest.length ? 'run' : page
}
/** The tab a page without one belongs to. */
const PARENT: Readonly<Record<string, string>> = { learner: 'results', run: 'runs', digest: 'reports' }
function placeOf(page: string): string {
  const name = PARENT[page] ?? page
  return PLACES.some(([place]) => place === name) ? name : 'help'
}

export const TopShape = ({ page }: { page: string }) => (
  <div className="top glass bones" inert>
    <i className="rim" />
    <span className="brand">
      <Mark />
      <Say as="b" size={[12, 11]} />
    </span>
    <div className="nav">
      {PLACES.map(([place, name]) => (
        <a key={place} aria-current={place === placeOf(page) ? 'page' : undefined}>
          <Named size={name} />
        </a>
      ))}
    </div>
    <div className="tools">
      <Bone className="btn find-all" />
      <Bone className="live-mark" />
      <Pill className="btn quiet switch" size={[5, 7]} />
      <Bone className="btn square switch" />
      <Pill className="btn quiet menu-open" size={4} />
    </div>
    <Ink of="top" />
  </div>
)

export function StepsShape({ page }: { page: string }) {
  const steps = STEPS[page] ?? HELP
  if (!steps.length) return null
  return (
    <div className="bones trail-row wrap" inert>
      <div className="trail">
        <ol>
          {steps.map((size, at) => (
            <li key={at}>
              {at > 0 && <Bone className="trail-gap" />}
              {at < steps.length - 1 ? (
                <a>
                  <Named size={size} />
                </a>
              ) : (
                <span className="trail-here">
                  <Named size={size} />
                </span>
              )}
            </li>
          ))}
        </ol>
      </div>
      <Ink of="trail" />
    </div>
  )
}

export function PhoneBarShape({ page }: { page: string }) {
  const places = PLACES.filter(([, , name]) => name)
  return (
    <div className="tabbar glass bones" inert style={{ '--tabs': places.length }}>
      <i className="rim" />
      {places.map(([place, , name = 4]) => (
        <a key={place} aria-current={place === placeOf(page) ? 'page' : undefined}>
          <Named size={name} />
        </a>
      ))}
      <Ink of="tabbar" />
    </div>
  )
}
