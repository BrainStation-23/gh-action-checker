/** Whether every word that was typed is in one of the texts. */
export function hasAll(find: string, ...texts: readonly string[]): boolean {
  const inside = texts.join(' ').toLowerCase()
  return find
    .toLowerCase()
    .split(/\s+/)
    .every(word => inside.includes(word))
}
