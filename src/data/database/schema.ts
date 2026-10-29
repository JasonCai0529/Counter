/** Production schema version. PRAGMA user_version advances only after success. */
export const SCHEMA_VERSION = 5;

/**
 * docs/06 schema as of v4 — frozen: the v3→v4 migration builds exactly this.
 * Later versions are applied on top (see SCHEMA_V5_STEP). Derived truth (totals, target reached, streaks, periods) is
 * deliberately absent: it is recomputed from raw entries + configuration.
 */
export const SCHEMA_V4 = `
CREATE TABLE IF NOT EXISTS counters (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL CHECK (length(trim(title)) > 0),
  mode TEXT NOT NULL CHECK (mode IN ('tap','amount')),
  target REAL CHECK (target IS NULL OR target > 0),
  unit TEXT NOT NULL DEFAULT '',
  period TEXT NOT NULL CHECK (period IN ('daily','weekly','monthly','lifetime')),
  anchor_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','completed','archived')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  completed_at INTEGER,
  archived_at INTEGER
);

CREATE TABLE IF NOT EXISTS entries (
  id TEXT PRIMARY KEY,
  counter_id TEXT NOT NULL,
  value REAL NOT NULL CHECK (value > 0),
  note TEXT CHECK (note IS NULL OR length(note) <= 160),
  logged_at INTEGER NOT NULL,
  local_date TEXT NOT NULL,
  timezone_offset_minutes INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (counter_id) REFERENCES counters(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS counter_rewards (
  counter_id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('video','audio')),
  relative_path TEXT NOT NULL,
  original_name TEXT NOT NULL,
  bytes INTEGER NOT NULL CHECK (bytes >= 0),
  duration_ms INTEGER,
  added_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (counter_id) REFERENCES counters(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS counter_reminders (
  counter_id TEXT PRIMARY KEY,
  enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0,1)),
  time_minutes INTEGER NOT NULL DEFAULT 1200 CHECK (time_minutes BETWEEN 0 AND 1439),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (counter_id) REFERENCES counters(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_counters_status_sort ON counters(status, sort_order);
CREATE INDEX IF NOT EXISTS idx_entries_counter_logged ON entries(counter_id, logged_at DESC);
CREATE INDEX IF NOT EXISTS idx_entries_counter_local_date ON entries(counter_id, local_date);
CREATE INDEX IF NOT EXISTS idx_entries_logged ON entries(logged_at DESC);
`;

/**
 * v4 → v5: how a Counter's target is reached. Existing Counters keep the
 * cumulative meaning; no entry is touched.
 */
export const SCHEMA_V5_STEP = `
ALTER TABLE counters ADD COLUMN goal TEXT NOT NULL DEFAULT 'total' CHECK (goal IN ('total','single'));
`;

export const V4_TABLES = ['counters', 'entries', 'counter_rewards', 'counter_reminders'] as const;

/** Applied on every connection: SQLite pragmas are per-connection. */
export const CONNECTION_PRAGMAS = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;
`;
