// A learner's id is made of a name, and an address holds it, as it may hold a branch or a commit. While people are hidden
// the address wears them unreadable; they can always be read back, so a copied link and the way back still work.
const OPEN = /([a-z][a-z0-9-]*?)--([a-z0-9][a-z0-9-]*)/g
const COVERED = /--_([A-Za-z0-9]+)/g
/** All that `code` lets through: anything else was never written by it. */
const PRINTED = /^[\x20-\x7e]*$/
const PERSON = /^[a-z0-9][a-z0-9-]*$/
const OPEN_VALUE = /([?&](?:ref|commit|at|branch|q|find|(?:is|not)\.(?:checked|branch))=)([^&#~][^&#]*)/g
const COVERED_VALUE = /([?&](?:ref|commit|at|branch|q|find|(?:is|not)\.(?:checked|branch))=)~([\w.]+)/g

/* no dash in it, as two of them part the module from the person */
const code = (text: string) =>
  btoa(text.replace(/[^\x20-\x7e]+/gu, encodeURIComponent))
    .replace(/=+$/, '')
    .replaceAll('+', '.')
    .replaceAll('/', '_')
/** An address that was cut or typed wrong stays as it is. */
function decode(whole: string, coded: string): string {
  try {
    const text = atob(coded.replaceAll('.', '+').replaceAll('_', '/'))
    return PRINTED.test(text) ? text : whole
  } catch {
    return whole
  }
}

const isOurs = (address: string) => !address.startsWith('/api/')
export const cover = (address: string): string =>
  isOurs(address)
    ? address
        .replace(OPEN_VALUE, (_, name: string, value: string) => `${name}~${code(value)}`)
        .replace(OPEN, (_, module: string, person: string) => `${module}--_${code(person)}`)
    : address

export const uncover = (address: string): string =>
  address
    .replace(COVERED, (whole, coded: string) => {
      const person = decode('', coded)
      return PERSON.test(person) ? `--${person}` : whole
    })
    .replace(COVERED_VALUE, (whole, name: string, coded: string) => name + decode(whole.slice(name.length), coded))
