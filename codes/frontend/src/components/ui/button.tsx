import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Icon } from '@/components/ui/icon'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { icon?: string; look?: 'plain' | 'solid' | 'quiet'; children?: ReactNode }

export function Button({ icon, look = 'plain', children, className = '', ...rest }: ButtonProps) {
  return (
    <button type="button" className={`btn ${look} ${children ? '' : 'square'} ${className}`} {...rest}>
      {icon && <Icon name={icon} />}
      {children && <span>{children}</span>}
    </button>
  )
}

interface CopyProps {
  text: string
  label: string
  icon?: string
  /** said on the button itself, before and after it is pressed */
  says?: readonly [before: string, after: string]
}
export function CopyButton({ text, label, icon = 'copy', says }: CopyProps) {
  const [done, setDone] = useState(false)
  useEffect(() => {
    if (!done) return
    const timer = window.setTimeout(() => {
      setDone(false)
    }, 1400)
    return () => {
      window.clearTimeout(timer)
    }
  }, [done])
  return (
    <Button
      look="quiet"
      icon={done ? 's-pass' : icon}
      data-done={done || undefined}
      aria-label={says ? undefined : label}
      title={label}
      data-testid="copy"
      onClick={() => {
        navigator.clipboard.writeText(text).then(
          () => {
            setDone(true)
          },
          () => undefined,
        )
      }}
    >
      {says?.[done ? 1 : 0]}
    </Button>
  )
}
