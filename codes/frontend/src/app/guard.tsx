// What shows while a page loads, and when the server does not answer.
import { Component, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Empty } from '@/components/ui/feedback'
import { LANGS } from '@/lib/enums'
import type { Lang } from '@/lib/enums.generated'

/* Shows before any words can load, so it cannot ask for them. */
const DOWN: Record<Lang, readonly [title: string, text: string, again: string]> = {
  en: ['The server did not answer', 'Start it again, then reload this page.', 'Reload'],
  bn: ['সার্ভার সাড়া দেয়নি', 'সার্ভারটি আবার চালু করুন, তারপর পেজটি রিলোড করুন।', 'রিলোড'],
}

export class Guard extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  override render() {
    if (!this.state.failed) return this.props.children
    const [title, text, again] = DOWN[LANGS.or(document.documentElement.lang, 'en')]
    return (
      <main className="wrap">
        <Empty icon="s-missing" title={title}>
          <p>{text}</p>
          <Button look="solid" icon="sync" onClick={() => location.reload()}>
            {again}
          </Button>
        </Empty>
      </main>
    )
  }
}

export const Bones = () => (
  <main className="wrap bones" aria-busy="true">
    <span className="bone head" />
    <span className="bone line" />
    <span className="bone block" />
  </main>
)
