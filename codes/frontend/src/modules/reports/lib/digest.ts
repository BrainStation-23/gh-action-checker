// The two drawn reports: their addresses, their files, and the colours of what they show.
import type { DigestMark } from '@/lib/dto'
import { closed } from '@/lib/enums'
import { DIGEST_NAME, type DigestName, type ExportFormat, type Lang } from '@/lib/enums.generated'
import { warm } from '@/lib/warmth'

export const DIGESTS = closed(DIGEST_NAME)
export const DIGEST_ICON: Readonly<Record<DigestName, string>> = { group: 'people', student: 'user' }
/** What the address calls the group or the person a report is about. */
const SUBJECT_PARAM: Readonly<Record<DigestName, string>> = { group: 'module', student: 'learner' }

export const digestLink = (name: DigestName, subject = ''): string =>
  subject ? `/reports/${name}?${new URLSearchParams({ [SUBJECT_PARAM[name]]: subject }).toString()}` : `/reports/${name}`
export const digestOf = (name: DigestName, query: URLSearchParams): string => query.get(SUBJECT_PARAM[name]) ?? ''
export const digestFile = (name: DigestName, subject: string, form: ExportFormat, lang: Lang): string =>
  `/api/digests/${name}/file.${form}?${new URLSearchParams({ of: subject, lang }).toString()}`

export const markHue = ({ hue, heat = 0 }: DigestMark): string => (hue ? `hue-${hue}` : warm(heat))
/** A share in percent, for a place along a line. */
export const percentOf = (share = 0): number => Math.min(100, Math.max(0, share * 100))
