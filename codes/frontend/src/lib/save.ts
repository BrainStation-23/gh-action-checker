// Asks the server for a file and hands it to the browser, one at a time. While something is hidden the server makes no file
// about people: it says no, and the page tells why.
import { useState } from 'react'
import { say } from '@/components/ui/toast'
import { settingsDoor } from '@/lib/doors'
import { VEIL_ICON } from '@/lib/enums'
import { headerOf, http } from '@/lib/http'
import { move } from '@/lib/moves'
import { Trouble } from '@/lib/trouble'
import { hiddenKinds, saysHidden } from '@/lib/veil'
import { useWords } from '@/lib/words'

const NAME = /filename="([^"]+)"/
const KEPT_MS = 2000

async function fetchFile(url: string): Promise<string> {
  const answer = await http.get<Blob>(saysHidden(url), { responseType: 'blob', timeout: 0 })
  const name = NAME.exec(headerOf(answer, 'Content-Disposition') ?? '')?.[1] ?? 'report'
  const made = URL.createObjectURL(answer.data)
  Object.assign(document.createElement('a'), { href: made, download: name }).click()
  window.setTimeout(() => {
    URL.revokeObjectURL(made)
  }, KEPT_MS)
  return name
}

const REFUSED = 403
const isRefused = (error: unknown) => error instanceof Trouble && error.question.status === REFUSED

/** Says why a file about people is not made now, what would show in it, and where that is changed. */
export function useRefusal(): (from?: Element | null) => void {
  const { translate, list } = useWords()
  return from => {
    const [first = 'person', ...rest] = hiddenKinds()
    const what = list([first, ...rest].map(kind => translate(`names.${kind}`).toLowerCase()))
    if (from) move(from, 'refuse')
    say({
      icon: rest.length ? 'eye-off' : VEIL_ICON[first],
      text: translate('names.refused'),
      note: translate('names.refused.text', { what }),
      act: { label: translate('settings'), icon: 'setting', run: settingsDoor.tell },
    })
  }
}

export function useSave(): { busy: boolean; save: (url: string, onSaved?: () => void) => void } {
  const { translate } = useWords()
  const refuse = useRefusal()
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
        (error: unknown) => {
          if (isRefused(error)) refuse()
          else say(translate('export.failed'))
        },
      )
      .finally(() => {
        setBusy(false)
      })
  }
  return { busy, save }
}
