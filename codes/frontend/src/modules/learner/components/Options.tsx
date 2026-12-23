// How the page looks for this reader: where it starts, what it shows, the size of the text.
import { useCallback, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Segments } from '@/components/ui/segments'
import { useDismiss } from '@/lib/dom'
import { standOver } from '@/lib/over'
import { useWords } from '@/lib/words'
import { choose, FIELDS, useChoices } from '@/modules/learner/components/kit'

export function Options() {
  const { translate } = useWords()
  const [open, setOpen] = useState(false)
  const close = useCallback(() => {
    setOpen(false)
  }, [])
  const box = useDismiss<HTMLDivElement>(open, close)
  const { all, own } = useChoices()
  return (
    <div className="select end" ref={box}>
      <Button
        look="quiet"
        icon="sliders"
        aria-expanded={open}
        data-testid="learner-options"
        onClick={() => {
          setOpen(!open)
        }}
      >
        {translate('options')}
      </Button>
      {open && (
        <div ref={standOver} className="menu-box options">
          {FIELDS.map(field => (
            <div key={field.key}>
              <span>{translate(`option.${field.key}`)}</span>
              <Segments<string>
                label={translate(`option.${field.key}`)}
                testid={`learner-option-${field.key}`}
                value={all[field.key]}
                onPick={value => {
                  choose({ ...own, [field.key]: value })
                }}
                options={field.values.map((value, index) => ({
                  value,
                  icon: field.icons[index] ?? 'setting',
                  label: field.key === 'tab' ? translate(`tab.${value}`) : translate(`option.${field.key}.${value}`),
                }))}
              />
            </div>
          ))}
          <Button
            look="quiet"
            icon="undo"
            disabled={!Object.keys(own).length}
            data-testid="learner-options-reset"
            onClick={() => {
              choose({})
            }}
          >
            {translate('options.reset')}
          </Button>
        </div>
      )}
    </div>
  )
}
