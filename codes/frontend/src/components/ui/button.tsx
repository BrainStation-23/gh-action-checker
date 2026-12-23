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

export function CopyButton({ text, label, icon = 'copy' }: { text: string; label: string; icon?: string }) {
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
      aria-label={label}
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
    />
  )
}
