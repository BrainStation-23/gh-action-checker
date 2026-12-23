/** The folders of a branch's name, as in `feature/`, and the part that tells it apart. */
export function branchParts(name: string): [folders: string, own: string] {
  const start = name.lastIndexOf('/') + 1
  return [name.slice(0, start), name.slice(start)]
}
/** A comma parts the values in the address. Git allows one in a branch's name, but never a space. */
export const branchKey = (name: string): string => name.replaceAll(',', ' ')

const COMMIT = /^[0-9a-f]{40}$/
/** A commit's own number, and not a branch or a tag. */
export const isCommit = (ref: string): boolean => COMMIT.test(ref)
