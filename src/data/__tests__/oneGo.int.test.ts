import Database from 'better-sqlite3';

import { logger } from '../../platform/logging/logger';
import { SCHEMA_V4, SCHEMA_VERSION } from '../database/schema';
import { migrateDatabase } from '../migrations/migrate';
import { getCounterDetail } from '../queries/counterQueries';
import { getDashboard } from '../queries/dashboardQueries';
import { getPeriodHistory, getWindowTotal } from '../queries/historyQueries';
import { listPastCounters } from '../queries/pastQueries';
import { getHourAggregates, getStatistics } from '../queries/statisticsQueries';
import { createCounter, setCounterStatus, updateCounter } from '../repositories/counterRepository';
import { deleteEntry, recordProgress } from '../repositories/progressRepository';
import { ms } from './fixtures';
import { nodeConnection, openTestDb, tempDbFile, type TestDb } from './nodeSqlite';

const T0 = ms(2026, 10, 11, 9);
const TODAY = '2026-10-11';
const DAY = 86_400_000;
let db: TestDb;

beforeEach(async () => {
  db = await openTestDb();
});
afterEach(async () => {
  await db.dispose();
});

const pushups = (target: number | null = 10) =>
  createCounter(
    db,
    { title: 'Push-ups', mode: 'amount', goal: 'single', target, unit: 'reps', period: 'daily' },
    T0,
  );

describe('in-one-go Counters', () => {
  it('requires Amount mode and a target', async () => {
    await expect(
      createCounter(
        db,
        { title: 'X', mode: 'tap', goal: 'single', target: 10, unit: '', period: 'daily' },
        T0,
      ),
    ).rejects.toMatchObject({ code: 'validation' });
    await expect(pushups(null)).rejects.toMatchObject({ code: 'validation' });
    expect((await pushups()).goal).toBe('single');
  });

  it('reaches the target only when one attempt reaches it: 1 + 1 + 8 is not 10', async () => {
    const c = await pushups();
    for (const v of [1, 1, 8]) {
      const r = await recordProgress(db, { counterId: c.id, value: v }, T0 + v);
      expect(r.ceremony).toBe(false);
    }
    const detail = await getCounterDetail(db.read, c.id, TODAY);
    expect(detail?.currentTotal).toBe(8); // best attempt, not 10
    const hit = await recordProgress(db, { counterId: c.id, value: 10 }, T0 + 100);
    expect(hit).toMatchObject({ before: 8, after: 10, ceremony: true });
    // Exactly one CEREMONY per period, even for a better attempt.
    const more = await recordProgress(db, { counterId: c.id, value: 14 }, T0 + 200);
    expect(more).toMatchObject({ before: 10, after: 14, ceremony: false });
  });

  it('a shorter attempt after a longer one never lowers or raises the best', async () => {
    const c = await pushups();
    await recordProgress(db, { counterId: c.id, value: 7 }, T0);
    const r = await recordProgress(db, { counterId: c.id, value: 3 }, T0 + 1);
    expect(r).toMatchObject({ before: 7, after: 7, ceremony: false });
  });

  it('deleting the winning attempt un-reaches the period', async () => {
    const c = await pushups();
    await recordProgress(db, { counterId: c.id, value: 6 }, T0);
    const win = await recordProgress(db, { counterId: c.id, value: 11 }, T0 + 1);
    await deleteEntry(db, win.entryId);
    const dash = await getDashboard(db.read, TODAY);
    expect(dash.counters[0]).toMatchObject({ currentTotal: 6, targetReached: false });
    expect(dash.counters[0]!.fraction).toBe(0); // all or nothing
  });

  it('dashboard, history and statistics use the best attempt', async () => {
    const c = await pushups();
    // Day 1: 4 + 9 (best 9, missed). Day 2: 10 (hit). Today: 5.
    await recordProgress(db, { counterId: c.id, value: 4, loggedAt: T0 }, T0 + 2 * DAY);
    await recordProgress(db, { counterId: c.id, value: 9, loggedAt: T0 + 1 }, T0 + 2 * DAY);
    await recordProgress(db, { counterId: c.id, value: 10, loggedAt: T0 + DAY }, T0 + 2 * DAY);
    await recordProgress(db, { counterId: c.id, value: 5 }, T0 + 2 * DAY);
    const today = '2026-10-13';

    const dash = await getDashboard(db.read, today);
    expect(dash.counters[0]).toMatchObject({
      currentTotal: 5,
      todayTotal: 5,
      targetReached: false,
    });
    expect(dash.counters[0]!.recent.slice(-3).map((r) => r.total)).toEqual([9, 10, 5]);

    const history = await getPeriodHistory(db.read, c, today);
    expect(history.periods.map((p) => [p.total, p.hit])).toEqual([
      [5, false],
      [10, true],
      [9, false],
    ]);

    const stats = await getStatistics(db.read, c, today);
    expect(stats.lifetimeTotal).toBe(10); // best ever
    expect(stats.bestPeriod?.total).toBe(10);
    expect(stats.targetHits).toBe(1);
    expect(stats.entryCount).toBe(4);

    expect(await getWindowTotal(db.read, c.id, history.periods[2]!.window, 'single')).toEqual({
      total: 9,
      entryCount: 2,
    });

    await setCounterStatus(db, c.id, 'completed', T0 + 2 * DAY);
    expect((await listPastCounters(db.read))[0]?.lifetimeTotal).toBe(10);
  });

  it('locks the goal once entries exist', async () => {
    const c = await pushups();
    await recordProgress(db, { counterId: c.id, value: 3 }, T0);
    await expect(
      updateCounter(db, c.id, {
        title: c.title,
        mode: 'amount',
        goal: 'total',
        target: 10,
        unit: 'reps',
        period: 'daily',
      }),
    ).rejects.toMatchObject({ code: 'mode_locked' });
  });
});

describe('v4 → v5 migration', () => {
  it('adds goal = total to existing Counters and leaves entries untouched', async () => {
    const loc = tempDbFile();
    const raw = new Database(loc.file);
    raw.exec(SCHEMA_V4);
    raw.exec(`
      INSERT INTO counters (id, title, mode, target, unit, period, anchor_date, status, sort_order, created_at, updated_at)
      VALUES ('c1', 'Gym', 'tap', 3, '', 'daily', '2026-10-01', 'active', 0, 1, 1);
      INSERT INTO entries VALUES ('e1', 'c1', 2, NULL, 1, '2026-10-01', 0, 1);
      PRAGMA user_version = 4;
    `);
    raw.close();
    const conn = nodeConnection(loc.file);
    const res = await migrateDatabase(conn, logger);
    expect(res).toMatchObject({ from: 4, to: SCHEMA_VERSION });
    expect(await conn.get('SELECT goal FROM counters')).toEqual({ goal: 'total' });
    expect(await conn.get('SELECT COUNT(*) AS n, SUM(value) AS t FROM entries')).toEqual({
      n: 1,
      t: 2,
    });
    await conn.close();
  });
});

describe('statistics of single entries', () => {
  it('counts attempts, their sum and attempts at the target for a one-go Counter', async () => {
    const c = await pushups(30);
    for (const v of [8, 12]) await recordProgress(db, { counterId: c.id, value: v }, T0);
    const todays = [8, 9, 10, 10, 11, 12, 6, 7, 8, 21];
    for (const [i, v] of todays.entries())
      await recordProgress(db, { counterId: c.id, value: v }, T0 + DAY + i * 60_000);
    await recordProgress(db, { counterId: c.id, value: 30 }, T0 + DAY + DAY / 4);
    const s = (await getStatistics(db.read, c, '2026-10-12')).insights;
    expect(s.current).toEqual({ entries: 11, sum: 132 });
    expect(s.today).toEqual({ entries: 11, sum: 132 });
    expect(s.recentDays).toEqual([
      { date: '2026-10-12', entries: 11, sum: 132, best: 30 },
      { date: '2026-10-11', entries: 2, sum: 20, best: 12 },
    ]);
    expect(s.entries).toBe(13);
    expect(s.sum).toBe(152);
    expect(s.reachedTarget).toBe(1);
    expect(s.bests).toMatchObject({ first: 12, beaten: 1, latestDate: '2026-10-12' });
  });

  it('places entries in the local hour they were logged', async () => {
    const c = await pushups();
    // Tests run in America/New_York: 7:30 PM local is 23:30 UTC, and 9:30 PM
    // is already the next day in UTC.
    for (let d = 0; d < 5; d++)
      await recordProgress(db, { counterId: c.id, value: 5 }, ms(2026, 10, 11 + d, 19, 30));
    await recordProgress(db, { counterId: c.id, value: 5 }, ms(2026, 10, 16, 21, 30));
    const rows = await getHourAggregates(db.read, c.id, c.target);
    expect(rows.map((r) => [r.date, r.hour])).toEqual([
      ['2026-10-11', 19],
      ['2026-10-12', 19],
      ['2026-10-13', 19],
      ['2026-10-14', 19],
      ['2026-10-15', 19],
      ['2026-10-16', 21],
    ]);
    const s = (await getStatistics(db.read, c, '2026-10-16')).insights;
    expect(s.rhythm?.dayPart).toEqual({ key: 'evening', days: 5 });
  });
});
