import type { SqlConnection, SqlExecutor } from './types';

/**
 * Ordered mutations are serialized (docs/05): two rapid taps must not both
 * read the same `before` and both claim a target crossing. Reads use a
 * separate connection and never wait here.
 */
export class WriteQueue {
  private tail: Promise<unknown> = Promise.resolve();
  private depth = 0;

  enqueue<T>(work: () => Promise<T>): Promise<T> {
    this.depth += 1;
    const run = this.tail.then(work, work);
    this.tail = run.then(
      () => {
        this.depth -= 1;
      },
      () => {
        this.depth -= 1;
      },
    );
    return run;
  }

  /** Writes queued or running. */
  get pending(): number {
    return this.depth;
  }

  /** Resolves once everything queued so far has settled. */
  drain(): Promise<void> {
    return this.tail.then(() => undefined);
  }
}

/**
 * BEGIN IMMEDIATE takes the write lock up front, so the read-compute-insert
 * of a progress write is atomic: complete row or no row, never partial state.
 */
export async function inTransaction<T>(
  conn: SqlConnection,
  fn: (tx: SqlExecutor) => Promise<T>,
): Promise<T> {
  await conn.exec('BEGIN IMMEDIATE');
  try {
    const result = await fn(conn);
    await conn.exec('COMMIT');
    return result;
  } catch (error) {
    try {
      await conn.exec('ROLLBACK');
    } catch {
      // The original error is the meaningful one; a failed rollback means
      // SQLite already rolled back (e.g. after SQLITE_FULL).
    }
    throw error;
  }
}

/** Read connection, write connection and the queue that owns the latter. */
export type AppDatabase = {
  read: SqlConnection;
  writeConnection: SqlConnection;
  queue: WriteQueue;
};

/** Run `fn` as one serialized transaction on the write connection. */
export function writeTransaction<T>(
  db: AppDatabase,
  fn: (tx: SqlExecutor) => Promise<T>,
): Promise<T> {
  return db.queue.enqueue(() => inTransaction(db.writeConnection, fn));
}
