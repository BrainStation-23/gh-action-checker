// What is asked of the report now, and the way to ask for something else.
import { useMemo } from 'react'
import type { ReportName } from '@/lib/enums.generated'
import { go, useRoute } from '@/lib/router'
import { changed, type Changes } from '@/modules/reports/lib/query'

export interface View {
  name: ReportName
  query: URLSearchParams
  picked: (key: string) => string[]
  set: (changes: Changes) => void
}

export function useView(name: ReportName): View {
  const { query } = useRoute()
  return useMemo(
    () => ({
      name,
      query,
      picked: key => query.getAll(`is.${key}`),
      set: changes => {
        go(changed(name, new URLSearchParams(location.search), changes), { replace: true, keepScroll: true })
      },
    }),
    [name, query],
  )
}
