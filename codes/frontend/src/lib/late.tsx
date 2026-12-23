// A part of the site whose code comes when it is wanted. React's own `lazy` keeps a failure for good; this one asks again.
import { use, type ComponentType } from 'react'
import { reloadOnce } from '@/lib/build'
import { held } from '@/lib/held'
import { onNextPage, Trouble } from '@/lib/trouble'

interface Code<Props> {
  default: ComponentType<Props>
}
export interface Late<Props> {
  Part: ComponentType<Props>
  /** fetches the code before the part is shown */
  load: () => Promise<unknown>
}

export function late<Props extends object>(get: () => Promise<Code<Props>>): Late<Props> {
  let code: Promise<Code<Props>> | undefined
  let wanted = false
  const forget = () => {
    code = undefined
  }
  const again = async () => {
    forget()
    await load().catch(() => undefined)
  }
  /* What was only fetched ahead is asked for again when it is opened: Safari stops such a file when the page is left. */
  const whole = async (): Promise<Code<Props>> => {
    const found = await get().catch(() => undefined)
    if (found) return found
    if (!wanted) forget()
    else if (reloadOnce()) return new Promise(() => undefined)
    onNextPage(forget)
    throw new Trouble('code', again)
  }
  const load = () => (code ??= held(whole()))
  const open = () => {
    wanted = true
    return load()
  }
  function Part(props: Props) {
    const { default: Shown } = use(open())
    return <Shown {...props} />
  }
  return { Part, load }
}
