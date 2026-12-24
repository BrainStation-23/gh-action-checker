// Puts a text on the clipboard and says whether it is there. The browser gives its clipboard only to a page on https or on
// this very machine; a site opened by a plain address of the office goes the old way, over a field nobody sees.
function byField(text: string): boolean {
  const before = document.activeElement
  const field = Object.assign(document.createElement('textarea'), { value: text, readOnly: true, className: 'sr' })
  /* beside what was pressed: a dialog lets nothing outside it be chosen */
  ;(before?.parentElement ?? document.body).append(field)
  field.select()
  // eslint-disable-next-line @typescript-eslint/no-deprecated, sonarjs/deprecation -- nothing newer works without https
  const isDone = document.execCommand('copy')
  field.remove()
  if (before instanceof HTMLElement) before.focus({ preventScroll: true })
  return isDone
}

export async function copied(text: string): Promise<boolean> {
  if (!window.isSecureContext) return byField(text)
  return navigator.clipboard.writeText(text).then(
    () => true,
    () => false,
  )
}
