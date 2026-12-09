/** Lower-case, trimmed, inner whitespace collapsed: the identity of a leave type name (LM-V-01). */
export function normalizeNameKey(name: string): string {
  return name.replace(/\s+/g, ' ').trim().toLowerCase();
}
