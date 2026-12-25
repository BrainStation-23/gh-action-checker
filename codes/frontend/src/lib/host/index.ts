// The code host in force (codes/backend/resources/config/hosts.yml): how it is asked and where its pages are.
import type { HostLook, Learner, LearnerLimits } from '@/lib/dto'
import { pathOf } from '@/lib/host/ask'
import { github } from '@/lib/host/github'
import { gitlab } from '@/lib/host/gitlab'
import type { CodeHost } from '@/lib/host/types'

export { allowance } from '@/lib/host/ask'
export { ownCopy } from '@/lib/host/own'
export { HostError } from '@/lib/host/types'
export type {
  Blame,
  Branch,
  Change,
  CodeFound,
  CodeHost,
  Commit,
  DeepLook,
  FullCommit,
  Graph,
  Latest,
  GraphCommit,
  NamedPlace,
  Origin,
  Origins,
  Pull,
  Repo,
  Tag,
  Tree,
  Trouble,
} from '@/lib/host/types'

const DIALECTS: Readonly<Record<HostLook['speaks'], (host: HostLook, repo: string, limits: LearnerLimits) => CodeHost>> = { github, gitlab }

export const hostOf = (host: HostLook, repo: string, limits: LearnerLimits): CodeHost => DIALECTS[host.speaks](host, repo, limits)

const fill = (text: string, values: Readonly<Record<string, string>>) =>
  text.replace(/\{(\w+)\}/g, (whole, name: string) => values[name] ?? whole)

/** A page of the host: a repo, or something in it by its branch, commit or number. */
export const linkTo = (host: HostLook, page: keyof HostLook['links'], repo: string, ref: string | number = '', path = ''): string =>
  fill(host.links[page], { web: host.web, repo, ref: pathOf(String(ref)), path: pathOf(path) }).replace(/\/$/, '')

/** Where a learner's project stands: a repo may hold another module's work on another branch or in another folder. */
export const homeOf = (host: HostLook, { repo, branch, folder }: Pick<Learner, 'repo' | 'branch' | 'folder'>): string =>
  branch ? linkTo(host, 'folder', repo, branch, folder) : linkTo(host, 'repo', repo)

/** The picture of a repo's owner, or nothing when the host gives none. */
export const pictureOf = (host: HostLook, repo: string): string => {
  const owner = repo.split('/')[0] ?? ''
  return host.avatar && owner ? fill(host.avatar, { owner: encodeURIComponent(owner) }) : ''
}
