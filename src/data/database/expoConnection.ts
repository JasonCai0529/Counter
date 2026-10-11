import type { SQLiteBindValue, SQLiteDatabase } from 'expo-sqlite';

import type { SqlConnection, SqlValue } from './types';

export type ExpoConnection = SqlConnection & { raw: SQLiteDatabase };

/** expo-sqlite behind the data layer's SqlConnection interface. */
export function wrapExpoDatabase(raw: SQLiteDatabase): ExpoConnection {
  const bind = (params?: readonly SqlValue[]) => (params ?? []) as SQLiteBindValue[];
  return {
    raw,
    exec: (sql) => raw.execAsync(sql),
    async run(sql, params) {
      const r = await raw.runAsync(sql, bind(params));
      return { changes: r.changes, lastInsertRowId: r.lastInsertRowId };
    },
    get: <T>(sql: string, params?: readonly SqlValue[]) => raw.getFirstAsync<T>(sql, bind(params)),
    all: <T>(sql: string, params?: readonly SqlValue[]) => raw.getAllAsync<T>(sql, bind(params)),
    close: () => raw.closeAsync(),
  };
}
