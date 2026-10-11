import Database from 'better-sqlite3';

/**
 * Builds prototype (schema v3) databases exactly as the prototype's db.ts
 * would have left them, for migration fixture tests (docs/07).
 */
export type LegacyTask = {
  id: string;
  title: string;
  mode: 'tap' | 'amount';
  target: number | null;
  unit: string;
  period?: 'daily' | 'weekly' | 'monthly';
  anchor: number;
  created_at: number;
};
export type LegacyEntry = {
  id: string;
  task_id: string | null;
  value: number;
  logged_at: number;
  local_date: string;
};

export function buildV3(
  file: string,
  data: {
    tasks?: LegacyTask[];
    entries?: LegacyEntry[];
    media?: {
      kind: string;
      uri: string;
      name: string;
      bytes: number;
      duration_ms: number | null;
    } | null;
  },
): void {
  const db = new Database(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE tasks (
      id TEXT PRIMARY KEY, title TEXT NOT NULL, mode TEXT NOT NULL, target REAL,
      unit TEXT NOT NULL, period TEXT NOT NULL DEFAULT 'daily',
      anchor INTEGER NOT NULL, created_at INTEGER NOT NULL
    );
    CREATE TABLE entries (
      id TEXT PRIMARY KEY, task_id TEXT, value REAL NOT NULL,
      logged_at INTEGER NOT NULL, local_date TEXT NOT NULL
    );
    CREATE INDEX idx_entries_task ON entries(task_id);
    CREATE TABLE media (
      id INTEGER PRIMARY KEY CHECK (id = 1), kind TEXT NOT NULL, uri TEXT NOT NULL,
      name TEXT NOT NULL, bytes INTEGER NOT NULL, duration_ms INTEGER, added_at INTEGER NOT NULL
    );
    PRAGMA user_version = 3;
  `);
  const t = db.prepare(
    'INSERT INTO tasks (id, title, mode, target, unit, period, anchor, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  );
  for (const task of data.tasks ?? []) {
    t.run(
      task.id,
      task.title,
      task.mode,
      task.target,
      task.unit,
      task.period ?? 'daily',
      task.anchor,
      task.created_at,
    );
  }
  const e = db.prepare(
    'INSERT INTO entries (id, task_id, value, logged_at, local_date) VALUES (?, ?, ?, ?, ?)',
  );
  for (const entry of data.entries ?? [])
    e.run(entry.id, entry.task_id, entry.value, entry.logged_at, entry.local_date);
  if (data.media) {
    db.prepare(
      'INSERT INTO media (id, kind, uri, name, bytes, duration_ms, added_at) VALUES (1, ?, ?, ?, ?, ?, 0)',
    ).run(
      data.media.kind,
      data.media.uri,
      data.media.name,
      data.media.bytes,
      data.media.duration_ms,
    );
  }
  db.close();
}

/** A prototype v0 database: one global entries table, no tasks. */
export function buildV0(
  file: string,
  entries: { id: string; value: number; logged_at: number; local_date: string }[],
) {
  const db = new Database(file);
  db.exec(
    'CREATE TABLE entries (id TEXT PRIMARY KEY, value REAL NOT NULL, logged_at INTEGER NOT NULL, local_date TEXT NOT NULL);',
  );
  const e = db.prepare(
    'INSERT INTO entries (id, value, logged_at, local_date) VALUES (?, ?, ?, ?)',
  );
  for (const entry of entries) e.run(entry.id, entry.value, entry.logged_at, entry.local_date);
  db.close();
}

export const ms = (y: number, m: number, d: number, h = 12, min = 0) =>
  new Date(y, m - 1, d, h, min).getTime();
