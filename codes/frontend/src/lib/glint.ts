// The light on a card follows the pointer: one listener for the page writes where it is, once a frame at most.
const CARDS = '.glass, .panel, .fact, .stage, .learner-head'

export function followPointer(): () => void {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return () => undefined
  let frame = 0
  const move = (event: PointerEvent) => {
    if (frame) return
    frame = requestAnimationFrame(() => {
      frame = 0
      const card = event.target instanceof Element ? event.target.closest<HTMLElement>(CARDS) : null
      if (!card) return
      const box = card.getBoundingClientRect()
      card.style.setProperty('--mx', `${Math.round(event.clientX - box.left)}px`)
      card.style.setProperty('--my', `${Math.round(event.clientY - box.top)}px`)
    })
  }
  document.addEventListener('pointermove', move, { passive: true })
  return () => {
    document.removeEventListener('pointermove', move)
    cancelAnimationFrame(frame)
  }
}
