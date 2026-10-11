/**
 * The narrow SQL surface the data layer depends on. The app binds it to
 * expo-sqlite; integration tests bind it to a real SQLite file through
 * better-sqlite3, so repository/query/migration SQL is exercised for real.
 *
 * Every user value goes through `params` — never string interpolation.
 */
export type SqlValue = string | number | null | Uint8Array;

export type RunResult = { changes: number; lastInsertRowId: number };

export interface SqlExecutor {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: readonly SqlValue[]): Promise<RunResult>;
  get<T>(sql: string, params?: readonly SqlValue[]): Promise<T | null>;
  all<T>(sql: string, params?: readonly SqlValue[]): Promise<T[]>;
}

export interface SqlConnection extends SqlExecutor {
  close(): Promise<void>;
}
