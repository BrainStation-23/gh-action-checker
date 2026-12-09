const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Ids that are not UUIDs cannot exist, so callers answer 404 instead of asking the database. */
export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}
