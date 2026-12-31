# 06 — Data and Domain Model

## Fundamental rule

> **Individual ProgressEntry records are historical truth.**

Totals, percentages, period summaries, charts, target-hit rates, and Dashboard summaries are derived from Counter configuration + raw entries.

## Persistent entities

1. `Counter`
2. `ProgressEntry`
3. `CounterReward`
4. `CounterReminder`

Periods and statistics are derived, not persistent entities.

## Counter

Conceptual type:

```ts
type Counter = {
  id: string;
  title: string;
  mode: 'tap' | 'amount';
  target: number | null;
  unit: string;
  period: 'daily' | 'weekly' | 'monthly' | 'lifetime';
  anchorDate: string; // YYYY-MM-DD
  status: 'active' | 'completed' | 'archived';
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
  completedAt: number | null;
  archivedAt: number | null;
};
```

### IDs

Keep legacy IDs during migration. New IDs should be UUID-style collision-resistant strings.

### Title

Required, trimmed, non-empty.

### Mode

`tap` or `amount`. Mode may change only while no historical entries exist.

### Target

`NULL` or positive finite number.

### Unit

Optional to user; persist empty string rather than NULL.

### Period

`daily | weekly | monthly | lifetime`.

### Anchor date

Immutable local calendar creation date (`YYYY-MM-DD`). Period edits do not change the anchor.

### Status

Active, Completed, Archived. Completed/Archived preserve history and stop reminders.

### Ordering

Integer `sort_order`; update affected rows transactionally after drag ends.

## ProgressEntry

```ts
type ProgressEntry = {
  id: string;
  counterId: string;
  value: number;
  note: string | null;
  loggedAt: number;
  localDate: string;
  timezoneOffsetMinutes: number;
  createdAt: number;
};
```

Rules:

- every entry belongs to exactly one Counter;
- value > 0;
- Tap value = 1;
- note optional, max 160 chars, empty → NULL;
- `loggedAt` is when progress is considered to have occurred;
- `createdAt` is when the row was created;
- `localDate` preserves historical calendar-day intent;
- UTC offset supports historical wall-clock interpretation.

Retrospective logging changes `loggedAt`, not `createdAt`.

V1 rejects substantially future-dated entries.

## Deletion / undo

Corrections physically delete the entry. Do not create compensating negative values.

`recordTap()` should return `entryId`, `before`, `after`, and `ceremony` so the immediate Undo can delete the exact row.

## Target crossing

Authoritative rule inside the progress transaction:

```text
before < target && after >= target
```

No persistent `ceremonyAlreadyPlayed` flag is required. If a correction moves progress below target and a later entry crosses again, CEREMONY is legitimate again.

## Period semantics

Periods are derived from Counter configuration and entry dates.

### Daily

Local calendar day.

### Weekly

Seven-calendar-day blocks from `anchorDate`.

### Monthly

Creation-anchored month intervals with safe clamp for short months.

### Lifetime

All entries since Counter creation; no repeating boundary.

Changing period reinterprets grouping but never rewrites raw entries. V1 intentionally does not version historical configuration.

## Rewards

```ts
type CounterReward = {
  counterId: string;
  kind: 'audio' | 'video';
  relativePath: string;
  originalName: string;
  bytes: number;
  durationMs: number | null;
  /** Sounds only: the part that plays; null plays the whole sound (D-057). */
  clip: { startMs: number; lengthMs: number } | null;
  addedAt: number;
  updatedAt: number;
};
```

One reward per Counter. Prefer relative app-owned paths rather than durable absolute container URIs.

Limits (D-057):

- video ≤ 50 MB and ≤ 30 seconds;
- audio ≤ 10 minutes and ≤ 50 MB; the user plays the whole sound or a 15 s, 30 s, 45 s or 1 min part of it. The part is stored as `clip_start_ms` / `clip_ms`; the file is never cut.

A reward may remain configured while target is removed; it simply becomes dormant.

## Reminders

```ts
type CounterReminder = {
  counterId: string;
  enabled: boolean;
  timeMinutes: number; // 0...1439, default 1200 (8 PM)
  createdAt: number;
  updatedAt: number;
};
```

Scheduled iOS notification requests are runtime platform state, not domain truth.

## Recommended schema

```sql
CREATE TABLE counters (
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

CREATE TABLE entries (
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

CREATE TABLE counter_rewards (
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

CREATE TABLE counter_reminders (
  counter_id TEXT PRIMARY KEY,
  enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0,1)),
  time_minutes INTEGER NOT NULL DEFAULT 1200 CHECK (time_minutes BETWEEN 0 AND 1439),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (counter_id) REFERENCES counters(id) ON DELETE CASCADE
);
```

Indexes:

```sql
CREATE INDEX idx_counters_status_sort ON counters(status, sort_order);
CREATE INDEX idx_entries_counter_logged ON entries(counter_id, logged_at DESC);
CREATE INDEX idx_entries_counter_local_date ON entries(counter_id, local_date);
```

## Do not persist derived truth

Do not add authoritative columns for:

- current total;
- lifetime total;
- target reached;
- current streak;
- period rows.

These become stale when entries/configuration change.

## Read models

Create screen-oriented types such as:

- `DashboardReadModel`;
- `DashboardCounter`;
- `RecentActivityItem` / `ActivityPage` (paged on its own; `DashboardReadModel` has only the latest);
- `CounterReadModel`;
- `PeriodSummary`;
- `StatisticsReadModel`.

Targetless `progressFraction` is `null`, not `0`.

## History/pagination

Repeating Counter history returns period summaries then period entries. Lifetime history uses chronological keyset/cursor pagination (`logged_at`, `id`) rather than loading everything or large OFFSET scans.

## Statistics

Use SQLite for compact aggregation; use domain TypeScript for calendar/product interpretation.

Useful queries include lifetime `SUM(value)`, entry count, distinct active days, and daily aggregates. Generate anchored week/month boundaries in the period engine, then place compact daily aggregates into those buckets.

Current incomplete periods do not count as target misses.

## Lifecycle operations

Archive:

```text
status=archived, archived_at=now, completed_at=NULL
```

Complete:

```text
status=completed, completed_at=now, archived_at=NULL
```

Restore/Reopen:

```text
status=active, completed_at=NULL, archived_at=NULL
```

No historical entries are changed.

Inactive Counters reject new progress until explicitly restored/reopened. Historical correction may still be allowed.

## Counter deletion

Delete the Counter in a transaction; foreign keys cascade entries/reward/reminder rows. Then best-effort delete Counter reward directory and reconcile notifications.

## Migration: V3 → V4

Prototype is schema v3. Production V4 migration should:

1. preserve Counter/task IDs;
2. preserve valid entries;
3. rename/transform tasks → counters;
4. enforce non-empty titles (`Untitled Counter` for legacy blanks);
5. convert legacy epoch anchor to local `anchor_date`;
6. set all legacy status = active;
7. preserve visible ordering;
8. add note/timezone/createdAt fields;
9. discard only unreachable legacy `task_id IS NULL` orphan rows after diagnostic logging;
10. migrate global reward to independent per-Counter copies when possible;
11. create new constraints/indexes;
12. advance `PRAGMA user_version` only after successful migration.

Legacy entry `created_at = logged_at`. Preserve old `local_date` as historical day truth because exact original time-zone offset may not be reconstructable perfectly.

## Migration safety

Use transactional table migration, validate counts/invariants before commit, keep migrations idempotent, and maintain fixture tests for representative V3 databases.

## Growth expectation

Tens of thousands of local entries over many years remain an ordinary SQLite workload with indexes and paged reads. Do not add a backend merely for history size.

## Future sync compatibility

UUID IDs, raw entries, explicit timestamps, and no aggregate truth make future sync more feasible. Do not add user IDs, server revisions, tombstones, or conflict metadata until sync is actually designed.

## Invariants

- Every production Counter has a title.
- Every entry belongs to exactly one Counter.
- Every entry value is positive.
- Period rollover never deletes history.
- Target configuration does not own progress.
- Config changes do not rewrite raw entries.
- Completed/Archived Counters preserve history.
- Statistics are derived.
- Reward media is Counter-owned.
- Undo deletes the actual entry.
- Crossing truth is transactional.
