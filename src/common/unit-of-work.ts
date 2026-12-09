/**
 * Runs a block of repository calls as one atomic, serialised unit. Services use it for every
 * multi-step change (apply, approve, reject, cancel) so two requests cannot spend the same days.
 *
 * The implementation takes an in-process mutex and opens a Prisma interactive transaction
 * (SQLite serialises writers); repositories join the transaction automatically. Inside it the
 * `lock*` repository methods are plain reads, kept so callers state their locking order:
 * employee, then request, then balances ordered by year.
 * If `fn` throws, everything written inside is rolled back.
 */
export abstract class UnitOfWork {
  abstract runExclusive<T>(fn: () => Promise<T>): Promise<T>;
}
