// Asks the server for a file and hands it to the browser, one at a time.
import { useState } from 'react'
import { say } from '@/components/ui/toast'
import { useWords } from '@/lib/words'

const NAME = /filename="([^"]+)"/
const KEPT_MS = 2000

async function fetchFile(url: string): Promise<string> {
  const answer = await fetch(url)
  if (!answer.ok) throw new Error(String(answer.status))
  const name = NAME.exec(answer.headers.get('Content-Disposition') ?? '')?.[1] ?? 'report'
  const made = URL.createObjectURL(await answer.blob())
  Object.assign(document.createElement('a'), { href: made, download: name }).click()
  window.setTimeout(() => {
    URL.revokeObjectURL(made)
  }, KEPT_MS)
  return name
}

export function useSave(): { busy: boolean; save: (url: string, onSaved?: () => void) => void } {
  const { translate } = useWords()
  const [busy, setBusy] = useState(false)
  const save = (url: string, onSaved?: () => void) => {
    if (busy) return
    setBusy(true)
    say(translate('rep.making'))
    fetchFile(url)
      .then(
        name => {
          say(translate('export.saved', { name }))
          onSaved?.()
        },
        () => {
          say(translate('export.failed'))
        },
      )
      .finally(() => {
        setBusy(false)
      })
  }
  return { busy, save }
}
