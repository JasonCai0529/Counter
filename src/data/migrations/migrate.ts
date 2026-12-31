import type { Logger } from '../../platform/logging/logger';
import { AppError } from '../../shared/errors/AppError';
import {
  REQUIRED_TABLES,
  SCHEMA_V4,
  SCHEMA_V5_STEP,
  SCHEMA_V6_STEP,
  SCHEMA_V7_STEP,
  SCHEMA_V8_STEP,
  SCHEMA_V10_STEP,
  SCHEMA_V11_STEP,
  SCHEMA_V12_STEP,
  SCHEMA_V13_STEP,
  SCHEMA_VERSION,
} from '../database/schema';
import type { SqlConnection } from '../database/types';
import { inTransaction } from '../database/writeQueue';
import { legacyV0toV1, legacyV1toV2, legacyV2toV3, tableExists } from './legacy';
import { migrateV3ToV4, type V3ToV4Report } from './v3ToV4';

export type MigrationResult = {
  from: number;
  to: number;
  created: boolean;
  v4?: V3ToV4Report;
};

async function userVersion(db: SqlConnection): Promise<number> {
  const row = await db.get<{ user_version: number }>('PRAGMA user_version');
  return row?.user_version ?? 0;
}

/**
 * Brings a database to SCHEMA_VERSION. Idempotent: re-running on a current
 * database only verifies it. Each step commits together with its version
 * bump, so a failure leaves the previous version intact — and a failure is
 * always thrown, never swallowed. Nothing here ever deletes a database.
 */
export async function migrateDatabase(
  db: SqlConnection,
  log: Logger,
  now: number = Date.now(),
): Promise<MigrationResult> {
  const from = await userVersion(db);
  if (from > SCHEMA_VERSION) {
    throw new AppError('db_too_new', { detail: `user_version ${from} > ${SCHEMA_VERSION}` });
  }

  try {
    if (from === 0) {
      const legacy = (await tableExists(db, 'entries')) || (await tableExists(db, 'tasks'));
      if (!legacy) {
        await inTransaction(db, async (tx) => {
          await tx.exec(SCHEMA_V4);
          await tx.exec(SCHEMA_V5_STEP);
          await tx.exec(SCHEMA_V6_STEP);
          await tx.exec(SCHEMA_V7_STEP);
          await tx.exec(SCHEMA_V8_STEP);
          await tx.exec(SCHEMA_V11_STEP);
          await tx.exec(SCHEMA_V12_STEP);
          await tx.exec(SCHEMA_V13_STEP);
          await tx.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);
        });
        log.info('db.created', { version: SCHEMA_VERSION });
        return { from, to: SCHEMA_VERSION, created: true };
      }
    }

    let version = from;
    if (version < 1) {
      await inTransaction(db, legacyV0toV1);
      version = 1;
    }
    if (version < 2) {
      await inTransaction(db, legacyV1toV2);
      version = 2;
    }
    if (version < 3) {
      await inTransaction(db, legacyV2toV3);
      version = 3;
    }
    let v4: V3ToV4Report | undefined;
    if (version < 4) {
      v4 = await inTransaction(db, (tx) => migrateV3ToV4(tx, now, log));
      version = 4;
      log.info('db.migrated.v4', {
        counters: v4.counters,
        entries: v4.entries,
        droppedOrphans: v4.droppedOrphans,
        droppedInvalid: v4.droppedInvalid,
      });
    }

    if (version < 5) {
      await inTransaction(db, async (tx) => {
        await tx.exec(SCHEMA_V5_STEP);
        await tx.exec('PRAGMA user_version = 5');
      });
      version = 5;
      log.info('db.migrated.v5');
    }

    if (version < 6) {
      await inTransaction(db, async (tx) => {
        await tx.exec(SCHEMA_V6_STEP);
        await tx.exec('PRAGMA user_version = 6');
      });
      version = 6;
      log.info('db.migrated.v6');
    }

    if (version < 7) {
      await inTransaction(db, async (tx) => {
        await tx.exec(SCHEMA_V7_STEP);
        await tx.exec('PRAGMA user_version = 7');
      });
      version = 7;
      log.info('db.migrated.v7');
    }

    if (version < 8) {
      await inTransaction(db, async (tx) => {
        await tx.exec(SCHEMA_V8_STEP);
        await tx.exec('PRAGMA user_version = 8');
      });
      version = 8;
      log.info('db.migrated.v8');
    }

    // v9 (memos) was dropped again in v10, so a v8 database skips it.
    if (version < 10) {
      await inTransaction(db, async (tx) => {
        await tx.exec(SCHEMA_V10_STEP);
        await tx.exec('PRAGMA user_version = 10');
      });
      version = 10;
      log.info('db.migrated.v10');
    }

    if (version < 11) {
      await inTransaction(db, async (tx) => {
        await tx.exec(SCHEMA_V11_STEP);
        await tx.exec('PRAGMA user_version = 11');
      });
      version = 11;
      log.info('db.migrated.v11');
    }

    if (version < 12) {
      await inTransaction(db, async (tx) => {
        await tx.exec(SCHEMA_V12_STEP);
        await tx.exec('PRAGMA user_version = 12');
      });
      version = 12;
      log.info('db.migrated.v12');
    }

    if (version < 13) {
      await inTransaction(db, async (tx) => {
        await tx.exec(SCHEMA_V13_STEP);
        await tx.exec('PRAGMA user_version = 13');
      });
      version = 13;
      log.info('db.migrated.v13');
    }

    for (const table of REQUIRED_TABLES) {
      if (!(await tableExists(db, table))) throw new Error(`schema check: missing ${table}`);
    }
    if ((await userVersion(db)) !== SCHEMA_VERSION)
      throw new Error('schema check: version not advanced');
    return { from, to: version, created: false, v4 };
  } catch (error) {
    log.error('db.migration_failed', { from }, error);
    if (error instanceof AppError) throw error;
    throw new AppError('db_migration_failed', { cause: error, detail: String(error) });
  }
}
