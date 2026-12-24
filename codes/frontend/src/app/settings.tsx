// The settings in the bar: whether people are shown, the colours and the language.
import { useCallback, useEffect, useId, useState, type ReactNode } from 'react'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Switch } from '@/components/ui/switch'
import { say } from '@/components/ui/toast'
import { useDismiss } from '@/lib/dom'
import { settingsDoor } from '@/lib/doors'
import { LANGS, VEIL_ICON } from '@/lib/enums'
import { LANGUAGES, VEIL, type Lang } from '@/lib/enums.generated'
import { middleOf } from '@/lib/focus'
import { standOver } from '@/lib/over'
import { dress } from '@/lib/router'
import { flipTheme, useDark } from '@/lib/theme'
import { hideNames, isHidden, turnKind, useHidden, useHiddenKinds } from '@/lib/veil'
import { useWords } from '@/lib/words'

const SAMPLE = { branch: 'main', commit: 'a1b2c3d', day: '2026-01-15' } as const

/** `from` is the control that was pressed; without one it starts in the middle of the window. */
export function turnNames(from?: Element | null): void {
  hideNames(!isHidden(), from ? middleOf(from.getBoundingClientRect()) : { left: innerWidth / 2, top: innerHeight / 2 })
  dress()
}

/** Nobody real, as others see them now: what is blurred, and that the result is not. */
function SeenAs() {
  const { translate, date } = useWords()
  return (
    <div className="seen-as" aria-hidden="true">
      <Avatar name={translate('names.sample')} repo="" size="lg" />
      <p>
        <b data-tells="person">{translate('names.sample')}</b>
        <small>
          <code data-tells="branch">{SAMPLE.branch}</code>
          <code data-tells="commit">{SAMPLE.commit}</code>
          <span data-tells="date">{date(SAMPLE.day, 'short')}</span>
        </small>
      </p>
      <span className="chip tone-green">
        <Icon name="s-pass" />
        {translate('passed')}
      </span>
    </div>
  )
}

interface RowProps {
  icon: string
  hue: string
  name: string
  note?: string
  children: (id: string) => ReactNode
}
function Row({ icon, hue, name, note, children }: RowProps) {
  const id = useId()
  return (
    <div className="setting">
      <span className={`hue ${hue}`}>
        <Icon name={icon} />
      </span>
      <p>
        <b id={id}>{name}</b>
        {note && <small>{note}</small>}
      </p>
      {children(id)}
    </div>
  )
}

interface ChoiceProps {
  labelledBy: string
  options: readonly { key: string; name: string; icon?: string; lang?: string }[]
  now: string
  onPick: (button: Element, key: string) => void
}
/** Some that stand for each other: a press on one that is not chosen changes over. */
function Choice({ labelledBy, options, now, onPick }: ChoiceProps) {
  return (
    <div className="seg" role="group" aria-labelledby={labelledBy}>
      {options.map(({ key, name, icon, lang }) => (
        <button
          key={key}
          type="button"
          lang={lang}
          aria-pressed={key === now}
          data-testid={`settings-${key}`}
          onClick={event => {
            if (key !== now) onPick(event.currentTarget, key)
          }}
        >
          {icon && <Icon name={icon} />}
          {name}
        </button>
      ))}
    </div>
  )
}

/** What is hidden, each kind by itself. */
function Kinds() {
  const { translate } = useWords()
  const hidden = useHiddenKinds()
  return (
    <div className="hidden-kinds" role="group" aria-label={translate('names.what')}>
      {VEIL.map(kind => (
        <button
          key={kind}
          type="button"
          aria-pressed={hidden.includes(kind)}
          data-testid={`settings-hide-${kind}`}
          onClick={event => {
            turnKind(kind, middleOf(event.currentTarget.getBoundingClientRect()))
            dress()
          }}
        >
          <Icon name={VEIL_ICON[kind]} />
          {translate(`names.${kind}`)}
          <Icon name={hidden.includes(kind) ? 'eye-off' : 'eye'} />
        </button>
      ))}
    </div>
  )
}

function Rows({ onLang }: { onLang: (lang: Lang) => void }) {
  const { translate, lang } = useWords()
  const hidden = useHidden()
  const dark = useDark()
  return (
    <>
      <div className="setting-group">
        <Row icon="eye" hue="hue-blue" name={translate('names.hide')} note={translate(hidden ? 'names.hidden' : 'names.shown')}>
          {id => (
            <Switch
              on={hidden}
              onTurn={() => {
                turnNames(document.getElementById(id))
              }}
              labelledBy={id}
              testid="settings-names"
            />
          )}
        </Row>
        <Kinds />
      </div>
      <div className="setting-group">
        <Row icon={dark ? 'moon' : 'sun'} hue="hue-amber" name={translate('colours')}>
          {id => (
            <Choice
              labelledBy={id}
              now={dark ? 'dark' : 'light'}
              onPick={flipTheme}
              options={[
                { key: 'light', name: translate('colours.light'), icon: 'sun' },
                { key: 'dark', name: translate('colours.dark'), icon: 'moon' },
              ]}
            />
          )}
        </Row>
        <Row icon="lang" hue="hue-green" name={translate('lang')}>
          {id => (
            <Choice
              labelledBy={id}
              now={lang}
              onPick={(_, key) => {
                onLang(LANGS.or(key, lang))
              }}
              options={LANGS.values.map(key => ({ key, name: LANGUAGES[key].name, lang: key }))}
            />
          )}
        </Row>
      </div>
    </>
  )
}

/** A way out that would show who it is says so in place of opening. */
function useClosedLinks(): void {
  const { translate } = useWords()
  useEffect(() => {
    const tell = (event: Event) => {
      if (event instanceof KeyboardEvent && event.key !== 'Enter') return
      if (event.target instanceof Element && event.target.closest('[data-closed]')) say(translate('names.closed'))
    }
    document.addEventListener('click', tell)
    document.addEventListener('keydown', tell)
    return () => {
      document.removeEventListener('click', tell)
      document.removeEventListener('keydown', tell)
    }
  }, [translate])
}

export function Settings({ onLang }: { onLang: (lang: Lang) => void }) {
  const { translate } = useWords()
  const [open, setOpen] = useState(false)
  const close = useCallback(() => {
    setOpen(false)
  }, [])
  const box = useDismiss<HTMLDivElement>(open, close)
  const hidden = useHidden()
  useClosedLinks()
  useEffect(
    () =>
      settingsDoor.watch(() => {
        setOpen(true)
      }),
    [],
  )
  return (
    <div className="live-box" ref={box}>
      <Button
        look="quiet"
        icon="setting"
        data-hiding={hidden || undefined}
        aria-label={translate('settings')}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-tip={open ? undefined : [translate('settings'), hidden && translate('names.hint.on')].filter(Boolean).join(' · ')}
        data-testid="nav-settings"
        onClick={() => {
          setOpen(!open)
        }}
      />
      {open && (
        <div ref={standOver} className="menu-box settings-menu" role="dialog" aria-label={translate('settings')}>
          <SeenAs />
          <Rows onLang={onLang} />
        </div>
      )}
    </div>
  )
}
