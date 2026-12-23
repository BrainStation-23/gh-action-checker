import type { ApiCase, ApiPart, CollectionName } from '@/lib/enums.generated'

/** The API's own list (codes/backend/app/support/endpoints.py). */
export interface EndpointParam {
  name: string
  place: 'path' | 'query' | 'header'
  needed: boolean
  text: string
  usual: string | number | null
  values: string[]
}
export interface Endpoint {
  key: string
  tag: ApiPart
  method: 'GET' | 'POST'
  path: string
  title: string
  text: string
  example: string | null
  params: EndpointParam[]
  answers: [code: string, text: string][]
  cases: ApiAnswer[]
}
export interface Asked {
  method: 'GET' | 'POST'
  path: string
  headers: Record<string, string>
  body: unknown
}
/** One answer the API gave to an invented site (codes/backend/resources/api/examples.json), and what it means. */
export interface ApiAnswer {
  case: ApiCase
  /** which of several answers of one kind: a page, a part of a repo, a file type */
  about: string
  status: number
  asked: Asked
  headers: Record<string, string>
  bytes: number
  /** the body is shorter here than it was */
  cut: boolean
  title: string
  when: string
  do: string
  body: string
}
export interface Setting {
  name: string
  value: boolean | number | string
  usual: boolean | number | string
  text: string
}
export interface Collection {
  name: CollectionName
  title: string
  text: string
}
export interface ApiList {
  endpoints: Endpoint[]
  settings: Setting[]
  /** what each header of an answer is for */
  headers: Record<string, string>
  collections: Collection[]
}

export interface SyncState {
  running: boolean
  last: { ok: boolean; at: string; steps: { name: string; ok: boolean; tail: string[] }[] } | null
}
