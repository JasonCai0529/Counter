import { REQUIRED_TABLES } from '../database/schema';
import type { SqlExecutor } from '../database/types';

export type DatasetCounts = { counters: number; entries: number; rewards: number };

export type RestoreCheck =
  | { ok: true; counts: DatasetCounts; rewardPaths: { counterId: string; relativePath: string }[] }
  | { ok: false; reason: string };

const REWARD_REL = /^counters\/([A-Za-z0-9-]{1,64})\/reward\/([A-Za-z0-9-]{1,64}\.[a-z0-9]{1,5})$/;

export async function countDataset(db: SqlExecutor): Promise<DatasetCounts> {
  const row = await db.get<DatasetCounts>(
    `SELECT (SELECT COUNT(*) FROM counters) AS counters, (SELECT COUNT(*) FROM entries) AS entries,
            (SELECT COUNT(*) FROM counter_rewards) AS rewards`,
  );
  return row ?? { counters: 0, entries: 0, rewards: 0 };
}

/**
 * A backup is untrusted input (docs/08). After migration to the current
 * schema, the staged database must pass SQLite's own integrity and
 * foreign-key checks and every domain invariant, or nothing is replaced.
 */
export async function validateStagedDatabase(db: SqlExecutor): Promise<RestoreCheck> {
  const integrity = await db.all<{ integrity_check: string }>('PRAGMA integrity_check');
  if (integrity.length !== 1 || integrity[0]!.integrity_check !== 'ok') {
    return { ok: false, reason: 'The backup’s database is damaged.' };
  }
  for (const table of REQUIRED_TABLES) {
    const t = await db.get<{ n: number }>(
      "SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table' AND name = ?",
      [table],
    );
    if ((t?.n ?? 0) === 0) return { ok: false, reason: 'The backup is missing required data.' };
  }
  const fk = await db.all('PRAGMA foreign_key_check');
  if (fk.length > 0)
    return { ok: false, reason: 'The backup contains entries that don’t belong to any Counter.' };

  const bad = await db.get<{ n: number }>(
    `SELECT
       (SELECT COUNT(*) FROM counters WHERE length(trim(title)) = 0 OR mode NOT IN ('tap','amount')
          OR period NOT IN ('daily','weekly','monthly','lifetime') OR status NOT IN ('active','completed','archived')
          OR (target IS NOT NULL AND NOT (target > 0))
          OR measure NOT IN ('count','time') OR (measure = 'time' AND mode <> 'amount')
          OR checkoff NOT IN (0,1) OR (checkoff = 1 AND (mode <> 'tap' OR measure <> 'count' OR target IS NULL OR target <> 1))
          OR goal NOT IN ('total','single') OR (goal = 'single' AND (mode <> 'amount' OR target IS NULL))
          OR anchor_date NOT GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]') +
       (SELECT COUNT(*) FROM entries WHERE NOT (value > 0) OR counter_id IS NULL
          OR (note IS NOT NULL AND length(note) > 160)
          OR local_date NOT GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]') +
       (SELECT COUNT(*) FROM counter_reminders WHERE enabled NOT IN (0,1) OR time_minutes NOT BETWEEN 0 AND 1439) +
       (SELECT COUNT(*) FROM counter_rewards WHERE kind NOT IN ('audio','video')) +
       (SELECT COUNT(*) FROM day_tasks WHERE length(trim(title)) = 0 OR NOT (target > 0)
          OR checkoff NOT IN (0,1) OR (checkoff = 1 AND target <> 1)
          OR local_date NOT GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]') +
       (SELECT COUNT(*) FROM day_task_entries WHERE NOT (value > 0) OR task_id IS NULL) +
       (SELECT COUNT(*) FROM task_routines WHERE length(trim(title)) = 0 OR NOT (target > 0)
          OR checkoff NOT IN (0,1) OR (checkoff = 1 AND target <> 1)
          OR last_planned_date NOT GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]') AS n`,
  );
  if ((bad?.n ?? 0) > 0)
    return { ok: false, reason: 'The backup contains data Counter can’t use.' };

  const rewards = await db.all<{ counter_id: string; relative_path: string }>(
    'SELECT counter_id, relative_path FROM counter_rewards',
  );
  for (const r of rewards) {
    const m = REWARD_REL.exec(r.relative_path);
    if (!m || m[1] !== r.counter_id)
      return { ok: false, reason: 'The backup contains an unsafe file reference.' };
  }
  return {
    ok: true,
    counts: await countDataset(db),
    rewardPaths: rewards.map((r) => ({ counterId: r.counter_id, relativePath: r.relative_path })),
  };
}
