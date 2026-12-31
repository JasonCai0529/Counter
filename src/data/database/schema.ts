/** Production schema version. PRAGMA user_version advances only after success. */
export const SCHEMA_VERSION = 13;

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

/**
 * v5 → v6: the day's task list. A task belongs to one local calendar day and
 * always has a number to reach. Linked to a Counter, its progress is derived
 * from that Counter's entries on the day (nothing copied); on its own, it
 * owns its entries. Deleting a Counter keeps the task, unlinked.
 */
export const SCHEMA_V6_STEP = `
CREATE TABLE IF NOT EXISTS day_tasks (
  id TEXT PRIMARY KEY,
  local_date TEXT NOT NULL,
  title TEXT NOT NULL CHECK (length(trim(title)) > 0),
  target REAL NOT NULL CHECK (target > 0),
  unit TEXT NOT NULL DEFAULT '',
  counter_id TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (counter_id) REFERENCES counters(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS day_task_entries (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL,
  value REAL NOT NULL CHECK (value > 0),
  logged_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (task_id) REFERENCES day_tasks(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_day_tasks_date ON day_tasks(local_date, sort_order);
CREATE INDEX IF NOT EXISTS idx_day_tasks_counter ON day_tasks(counter_id);
CREATE INDEX IF NOT EXISTS idx_day_task_entries_task ON day_task_entries(task_id, logged_at DESC);
`;

/**
 * v6 → v7: timers (D-039). A time Counter is an Amount Counter whose amounts
 * are minutes; `measure` says so. A running session is only its start time —
 * elapsed time is always now − start, so it keeps counting while the app is
 * closed or killed, and survives restarts and backups. Existing Counters
 * become `count` and no entry is touched.
 */
export const SCHEMA_V7_STEP = `
ALTER TABLE counters ADD COLUMN measure TEXT NOT NULL DEFAULT 'count' CHECK (measure IN ('count','time'));
ALTER TABLE counters ADD COLUMN timer_started_at INTEGER;
`;

/**
 * v7 → v8: done-or-not Counters and tasks (D-041). `measure`'s CHECK can't
 * widen without rebuilding `counters` (a DROP would cascade into entries),
 * so a flag says it: a check Counter is stored as a Tap Counter (target 1,
 * no unit, measure 'count') with `checkoff = 1`. A check task has target 1
 * and no unit. Nothing existing changes.
 */
export const SCHEMA_V8_STEP = `
ALTER TABLE counters ADD COLUMN checkoff INTEGER NOT NULL DEFAULT 0 CHECK (checkoff IN (0,1));
ALTER TABLE day_tasks ADD COLUMN checkoff INTEGER NOT NULL DEFAULT 0 CHECK (checkoff IN (0,1));
`;

/**
 * v9 → v10: Memos removed (D-045). v9 added a standalone `memos` table
 * (D-042); the feature is gone, so the table and its index are dropped, memos
 * included, as the owner chose. Nothing references it; no other table changes.
 * A v8 database goes straight to v10 (it never had the table). New databases
 * never create it.
 */
export const SCHEMA_V10_STEP = `
DROP INDEX IF EXISTS idx_memos_updated;
DROP TABLE IF EXISTS memos;
`;

/**
 * v10 → v11: tasks that repeat every day (D-046). A routine is the plan for
 * the task; each day it is placed on the list once, as an ordinary
 * `day_tasks` row that remembers its routine. `last_planned_date` is the last
 * day it was placed: removing today's copy doesn't bring it back until
 * tomorrow, and a day nobody opened gets nothing. Additive.
 */
export const SCHEMA_V11_STEP = `
CREATE TABLE IF NOT EXISTS task_routines (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL CHECK (length(trim(title)) > 0),
  target REAL NOT NULL CHECK (target > 0),
  unit TEXT NOT NULL DEFAULT '',
  counter_id TEXT REFERENCES counters(id) ON DELETE SET NULL,
  checkoff INTEGER NOT NULL DEFAULT 0 CHECK (checkoff IN (0,1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  last_planned_date TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

ALTER TABLE day_tasks ADD COLUMN routine_id TEXT REFERENCES task_routines(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_day_tasks_routine_day
  ON day_tasks(routine_id, local_date) WHERE routine_id IS NOT NULL;
`;

/**
 * v11 → v12: planning ahead and tasks that take several days (D-051). A task
 * with `end_date` runs from `local_date` through `end_date` (inclusive), one
 * row and one number for the whole run; NULL keeps a one-day task. A routine
 * with `end_date` stops repeating after that day. Additive; existing rows are
 * one-day tasks and open-ended routines, as before.
 */
export const SCHEMA_V12_STEP = `
ALTER TABLE day_tasks ADD COLUMN end_date TEXT CHECK (end_date IS NULL OR end_date > local_date);
ALTER TABLE task_routines ADD COLUMN end_date TEXT;
CREATE INDEX IF NOT EXISTS idx_day_tasks_span ON day_tasks(end_date) WHERE end_date IS NOT NULL;
`;

/**
 * v12 → v13: the part of a sound reward that plays (D-057). Both null plays
 * the whole file; the file itself is never cut.
 */
export const SCHEMA_V13_STEP = `
ALTER TABLE counter_rewards ADD COLUMN clip_start_ms INTEGER CHECK (clip_start_ms IS NULL OR clip_start_ms >= 0);
ALTER TABLE counter_rewards ADD COLUMN clip_ms INTEGER CHECK (clip_ms IS NULL OR clip_ms > 0);
`;

export const V4_TABLES = ['counters', 'entries', 'counter_rewards', 'counter_reminders'] as const;
export const REQUIRED_TABLES = [
  ...V4_TABLES,
  'day_tasks',
  'day_task_entries',
  'task_routines',
] as const;

/** Applied on every connection: SQLite pragmas are per-connection. */
export const CONNECTION_PRAGMAS = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;
`;
