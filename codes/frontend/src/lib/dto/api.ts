import type { ApiCase, ApiPart, CollectionName, HttpMethod, ParamPlace, SitePart } from '@/lib/enums.generated'

/** The API's own list (codes/backend/app/support/endpoints.py). */
export interface EndpointParam {
  name: string
  place: ParamPlace
  needed: boolean
  text: string
  usual: string | number | boolean | null
  values: string[]
}
export interface Endpoint {
  key: string
  tag: ApiPart
  method: HttpMethod
  path: string
  title: string
  text: string
  example: string | null
  params: EndpointParam[]
  answers: [code: string, text: string][]
  cases: ApiAnswer[]
}
export interface Asked {
  method: HttpMethod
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

/** Whether the server is reading the repos now (/api/refresh). */
export interface Reading {
  reading: boolean
}
export interface HealthCheck {
  part: SitePart
  needed: boolean
  up: boolean
  /** how long it took to answer */
  ms: number
  /** a version, a size, a driver or the kind of an error */
  said: string
}
export interface HealthAnswer {
  ok: boolean
  checks: HealthCheck[]
}
export interface SyncState {
  running: boolean
  last: { ok: boolean; at: string; seconds: number; steps: { name: string; ok: boolean; seconds: number; tail: string[] }[] } | null
}
