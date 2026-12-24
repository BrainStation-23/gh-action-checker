// A button for what is closed while people are hidden: it stays where it was, wears a lock, and says why when it is pressed.
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { useRefusal } from '@/lib/save'
import { useHidden } from '@/lib/veil'
import { useWords } from '@/lib/words'

interface ClosedProps {
  label: string
  testid: string
  /** what stands here while everyone is shown */
  children: ReactNode
}
export function ClosedWhileHidden({ label, testid, children }: ClosedProps) {
  const { translate } = useWords()
  const refuse = useRefusal()
  if (!useHidden()) return children
  return (
    <Button
      icon="f-lock"
      className="closed"
      data-tip={`${label}: ${translate('names.refused')}`}
      data-testid={`${testid}-closed`}
      onClick={event => {
        refuse(event.currentTarget)
      }}
    >
      {label}
    </Button>
  )
}
