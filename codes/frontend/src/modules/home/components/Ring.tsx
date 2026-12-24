// The orb's ring of light: the voice-ring package, a canvas in a chunk of its own. Green once a check went well, red once it failed,
// blue and at work while one goes on; it bends toward a pointer that comes near. Left alone, or asked for stillness, it holds one frame.
import { useEffect, useState, useSyncExternalStore } from 'react'
import { VoiceRing, type VoiceOrbEmotion, type VoiceOrbState } from 'voice-ring'
import type { Run } from '@/lib/dto'

const WIDE = 96
const PHONE = 80
const REST_MS = 8000
const FEELS: Readonly<Record<Run['result'], VoiceOrbEmotion | null>> = {
  running: 'calm',
  passed: 'positive',
  failed: 'negative',
  stopped: null,
}

function useMedia(query: string): boolean {
  return useSyncExternalStore(
    told => {
      const list = matchMedia(query)
      list.addEventListener('change', told)
      return () => list.removeEventListener('change', told)
    },
    () => matchMedia(query).matches,
  )
}

function watchTheme(told: () => void) {
  const theme = new MutationObserver(told)
  theme.observe(document.documentElement, { attributeFilter: ['data-theme'] })
  return () => theme.disconnect()
}
const isDark = () => document.documentElement.dataset.theme === 'dark'

function doing(look: Run['result'] | null, pointed: boolean): VoiceOrbState {
  if (look === 'running') return 'processing'
  /* the package bends only a ring that waits */
  return pointed ? 'idle' : 'listening'
}

function useRest(awake: boolean): boolean {
  const [rests, setRests] = useState(false)
  useEffect(() => {
    if (awake) return
    const timer = window.setTimeout(setRests, REST_MS, true)
    return () => {
      window.clearTimeout(timer)
      setRests(false)
    }
  }, [awake])
  return rests
}

export default function Ring({ look, pointed }: { look: Run['result'] | null; pointed: boolean }) {
  const dark = useSyncExternalStore(watchTheme, isDark)
  const phone = useMedia('(max-width: 760px)')
  const still = useMedia('(prefers-reduced-motion: reduce)')
  const rests = useRest(pointed || look === 'running')
  return (
    <VoiceRing
      aria-hidden
      size={phone ? PHONE : WIDE}
      state={doing(look, pointed)}
      emotion={look && FEELS[look]}
      level={0.3}
      theme={dark ? 'dark' : 'light'}
      saturation={1.15}
      colorBrightness={dark ? 0.9 : 1}
      calm={0.32}
      idle={0.14}
      hoverBend={0.8}
      paused={still || rests}
    />
  )
}
