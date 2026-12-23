/** The first heading of a document, or the name it is kept under. */
export const titleOf = (text: string, name: string) => /^#\s+(.+)$/m.exec(text)?.[1] ?? name
