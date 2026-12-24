// What is asked of the report now, and the way to ask for something else.
import { useMemo } from 'react'
import type { ReportName } from '@/lib/enums.generated'
import { outOf, sided } from '@/lib/filters'
import { go, queryNow, useRoute } from '@/lib/router'
import { changed, type Changes } from '@/modules/reports/lib/query'

export interface View {
  name: ReportName
  query: URLSearchParams
  /** the values asked for, and with a minus the ones left out */
  picked: (key: string) => string[]
  pick: (key: string, values: readonly string[]) => void
  set: (changes: Changes) => void
}

export function useView(name: ReportName): View {
  const { query } = useRoute()
  return useMemo(() => {
    const set = (changes: Changes) => {
      go(changed(name, queryNow(), changes), { replace: true, keepScroll: true })
    }
    return {
      name,
      query,
      picked: key => [...query.getAll(`is.${key}`), ...query.getAll(`not.${key}`).map(outOf)],
      pick: (key, values) => {
        set({ [`is.${key}`]: sided(values, false), [`not.${key}`]: sided(values, true) })
      },
      set,
    }
  }, [name, query])
}
