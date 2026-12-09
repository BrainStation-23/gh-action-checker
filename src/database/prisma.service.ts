import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { AsyncLocalStorage } from 'node:async_hooks';
import { Mutex } from '../common/mutex';

export type DbClient = Prisma.TransactionClient;

const TRANSACTION_MAX_WAIT_MS = 10_000;
const TRANSACTION_TIMEOUT_MS = 15_000;
const BUSY_TIMEOUT_MS = 5_000;

/**
 * The only holder of the Prisma client (SQLite). Repositories read `db`, which is the open
 * transaction when called inside `transaction()` and the plain client otherwise.
 *
 * SQLite allows one writer at a time, so `transaction()` also takes an in-process mutex: units of
 * work run strictly one after another and a read-then-write inside one cannot interleave with
 * another. Rolls back if `fn` throws.
 */
@Injectable()
export class PrismaService implements OnModuleInit, OnModuleDestroy {
  private readonly transactionStore = new AsyncLocalStorage<DbClient>();
  private readonly mutex = new Mutex();

  constructor(readonly client: PrismaClient) {}

  get db(): DbClient {
    return this.transactionStore.getStore() ?? this.client;
  }

  get inTransaction(): boolean {
    return this.transactionStore.getStore() !== undefined;
  }

  transaction<T>(fn: () => Promise<T>): Promise<T> {
    if (this.inTransaction) return fn();
    return this.mutex.run(() =>
      this.client.$transaction((tx) => this.transactionStore.run(tx, fn), {
        maxWait: TRANSACTION_MAX_WAIT_MS,
        timeout: TRANSACTION_TIMEOUT_MS,
      }),
    );
  }

  async ping(): Promise<boolean> {
    try {
      await this.db.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  }

  async onModuleInit(): Promise<void> {
    await this.client.$connect();
    // Foreign keys are on by default in Prisma. WAL lets readers work during a write; the busy
    // timeout makes a second process wait instead of failing with SQLITE_BUSY.
    await this.client.$queryRawUnsafe('PRAGMA journal_mode = WAL');
    await this.client.$queryRawUnsafe(`PRAGMA busy_timeout = ${BUSY_TIMEOUT_MS}`);
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.$disconnect();
  }
}
