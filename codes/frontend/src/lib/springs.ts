// The movements themselves (lib/moves.ts). Only a transform moves, so nothing is laid out or painted again.
import { spring } from 'motion'
import { animate } from 'motion/mini'

const MOVES = {
  /** up from the foot of the window, a little past its place and back */
  arrive: [['translateY(34px) scale(0.92)', 'none'], { type: spring, bounce: 0.34, duration: 0.5 }],
  /** something in it changed */
  settle: [['scale(0.9)', 'none'], { type: spring, bounce: 0.42, duration: 0.42 }],
  /** no: left, right, still */
  refuse: [['none', 'translateX(-5px)', 'translateX(4px)', 'translateX(-2px)', 'none'], { duration: 0.34, ease: 'easeOut' }],
} as const
export type Move = keyof typeof MOVES

export function play(node: Element, name: Move): void {
  const [transform, options] = MOVES[name]
  void animate(node, { transform: [...transform] }, options)
}
