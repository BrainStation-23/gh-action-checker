// A promise that says what became of it where React looks first: what is already in is drawn without a wait.
interface Became {
  status?: 'fulfilled' | 'rejected'
  reason?: unknown
  value?: unknown
}

export function held<Data>(asked: Promise<Data>): Promise<Data> {
  asked.then(
    value => {
      void Object.assign(asked, { status: 'fulfilled', value })
    },
    (reason: unknown) => {
      void Object.assign(asked, { status: 'rejected', reason })
    },
  )
  return asked
}
export const became = (asked: Promise<unknown> | undefined): Became => (asked ? (asked as Promise<unknown> & Became) : {})
