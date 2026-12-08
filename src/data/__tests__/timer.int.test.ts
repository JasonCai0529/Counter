import { logger } from '../../platform/logging/logger';
import { SCHEMA_V4, SCHEMA_V5_STEP, SCHEMA_V6_STEP, SCHEMA_VERSION } from '../database/schema';
import { migrateDatabase } from '../migrations/migrate';
import { getCounterDetail } from '../queries/counterQueries';
import { getDashboard } from '../queries/dashboardQueries';
import { createCounter, setCounterStatus, updateCounter } from '../repositories/counterRepository';
import { recordProgress } from '../repositories/progressRepository';
import { listReminderCandidates, saveReminder } from '../repositories/reminderRepository';
import {
  discardTimer,
  runningTimers,
  startTimer,
  stopTimer,
  undoTimerStop,
} from '../repositories/timerRepository';
import { ms } from './fixtures';
import { nodeConnection, openTestDb, type TestDb, tempDbFile } from './nodeSqlite';

const CREATED = ms(2026, 10, 1, 9);
let db: TestDb;

beforeEach(async () => {
  db = await openTestDb();
});
afterEach(async () => {
  await db.dispose();
});

const study = (target: number | null = 60, goal: 'total' | 'single' = 'total') =>
  createCounter(
    db,
    {
      title: 'Study',
      mode: 'amount',
      goal,
      measure: 'time',
      target,
      unit: 'whatever',
      period: 'daily',
    },
    CREATED,
  );

const entries = (counterId: string) =>
  db.read.all<{ value: number; local_date: string; note: string | null }>(
    'SELECT value, local_date, note FROM entries WHERE counter_id = ? ORDER BY logged_at',
    [counterId],
  );

describe('time Counters', () => {
  it('are Amount Counters in minutes', async () => {
    const c = await study();
    expect(c).toMatchObject({
      mode: 'amount',
      measure: 'time',
      unit: 'min',
      timerStartedAt: null,
    });
    await expect(
      createCounter(db, {
        title: 'x',
        mode: 'tap',
        measure: 'time',
        target: null,
        unit: '',
        period: 'daily',
      }),
    ).rejects.toMatchObject({ code: 'validation' });
  });

  it('record a session as minutes when stopped, and judge the crossing', async () => {
    const c = await study(30);
    await startTimer(db, c.id, ms(2026, 10, 11, 9));
    expect((await getCounterDetail(db.read, c.id, '2026-10-11'))?.counter.timerStartedAt).toBe(
      ms(2026, 10, 11, 9),
    );
    const out = await stopTimer(db, c.id, ms(2026, 10, 11, 9, 25) + 30_000);
    expect(out).toMatchObject({ value: 25.5, before: 0, after: 25.5, ceremony: false });
    expect(out!.inCurrentPeriod).toBe(true);
    expect(await entries(c.id)).toEqual([{ value: 25.5, local_date: '2026-10-11', note: null }]);

    await startTimer(db, c.id, ms(2026, 10, 11, 14));
    const second = await stopTimer(db, c.id, ms(2026, 10, 11, 14, 10));
    expect(second).toMatchObject({ before: 25.5, after: 35.5, ceremony: true });
    const detail = await getCounterDetail(db.read, c.id, '2026-10-11');
    expect(detail?.counter.timerStartedAt).toBeNull();
    expect(detail?.currentTotal).toBe(35.5);
  });

  it('split a session across midnight, giving each day its own time', async () => {
    const c = await study();
    await startTimer(db, c.id, ms(2026, 10, 10, 23, 30));
    const out = await stopTimer(db, c.id, ms(2026, 10, 11, 0, 45));
    expect(await entries(c.id)).toEqual([
      { value: 30, local_date: '2026-10-10', note: null },
      { value: 45, local_date: '2026-10-11', note: null },
    ]);
    // Only today's share counts toward today.
    expect(out).toMatchObject({ value: 45, before: 0, after: 45, localDate: '2026-10-11' });
    expect(out!.entryIds).toHaveLength(2);
  });

  it('keep running across app restarts: only the start is stored', async () => {
    const c = await study();
    await startTimer(db, c.id, ms(2026, 10, 11, 9));
    db = await db.reopen();
    const out = await stopTimer(db, c.id, ms(2026, 10, 11, 11));
    expect(out!.value).toBe(120);
  });

  it('ignore a second start and refuse inactive or counting Counters', async () => {
    const c = await study();
    expect(await startTimer(db, c.id, ms(2026, 10, 11, 9))).toEqual({
      startedAt: ms(2026, 10, 11, 9),
    });
    expect(await startTimer(db, c.id, ms(2026, 10, 11, 10))).toEqual({
      startedAt: ms(2026, 10, 11, 9),
    });
    const reps = await createCounter(db, {
      title: 'Push-ups',
      mode: 'amount',
      target: null,
      unit: 'reps',
      period: 'daily',
    });
    await expect(startTimer(db, reps.id)).rejects.toMatchObject({ code: 'validation' });
    const done = await study();
    await setCounterStatus(db, done.id, 'completed');
    await expect(startTimer(db, done.id)).rejects.toMatchObject({ code: 'counter_inactive' });
  });

  it('record nothing for a slip of the finger', async () => {
    const c = await study();
    await startTimer(db, c.id, ms(2026, 10, 11, 9));
    expect(await stopTimer(db, c.id, ms(2026, 10, 11, 9) + 400)).toBeNull();
    await expect(stopTimer(db, c.id)).rejects.toMatchObject({ code: 'validation' });
    expect(await entries(c.id)).toEqual([]);
    expect(
      (await getCounterDetail(db.read, c.id, '2026-10-11'))?.counter.timerStartedAt,
    ).toBeNull();
  });

  it('undo a stop by resuming the session from its original start', async () => {
    const c = await study();
    await startTimer(db, c.id, ms(2026, 10, 10, 23));
    const out = await stopTimer(db, c.id, ms(2026, 10, 11, 1));
    expect(await undoTimerStop(db, out!)).toEqual({ resumed: true });
    expect(await entries(c.id)).toEqual([]);
    const detail = await getCounterDetail(db.read, c.id, '2026-10-11');
    expect(detail?.counter.timerStartedAt).toBe(ms(2026, 10, 10, 23));
  });

  it('discard a session without recording it', async () => {
    const c = await study();
    await startTimer(db, c.id, ms(2026, 10, 11, 9));
    expect(await discardTimer(db, c.id)).toEqual({ discarded: true });
    expect(await discardTimer(db, c.id)).toEqual({ discarded: false });
    expect(await entries(c.id)).toEqual([]);
  });

  it('keep the running session when the Counter is archived', async () => {
    const c = await study();
    await startTimer(db, c.id, ms(2026, 10, 11, 9));
    await setCounterStatus(db, c.id, 'archived', ms(2026, 10, 11, 9, 50));
    expect(await entries(c.id)).toEqual([{ value: 50, local_date: '2026-10-11', note: null }]);
  });

  it('also take typed durations and in-one-go sessions', async () => {
    const c = await study(45, 'single');
    await recordProgress(db, { counterId: c.id, value: 30, note: 'reading' }, ms(2026, 10, 11, 9));
    await startTimer(db, c.id, ms(2026, 10, 11, 10));
    const out = await stopTimer(db, c.id, ms(2026, 10, 11, 10, 40));
    // The best single session is 40 min: not yet 45 in one go.
    expect(out).toMatchObject({ before: 30, after: 40, ceremony: false });
    await startTimer(db, c.id, ms(2026, 10, 11, 12));
    expect(await stopTimer(db, c.id, ms(2026, 10, 11, 13))).toMatchObject({
      after: 60,
      ceremony: true,
    });
  });

  it('show the running start on the Dashboard', async () => {
    const c = await study();
    await startTimer(db, c.id, ms(2026, 10, 11, 9));
    const dash = await getDashboard(db.read, '2026-10-11');
    expect(dash.counters[0]?.counter).toMatchObject({
      measure: 'time',
      timerStartedAt: ms(2026, 10, 11, 9),
    });
  });

  it('count a running timer as progress today for reminders', async () => {
    const c = await study();
    await saveReminder(db, c.id, { enabled: true, timeMinutes: 20 * 60 });
    expect((await listReminderCandidates(db.read))[0]?.lastProgressDate).toBeNull();
    await startTimer(db, c.id);
    const today = new Date();
    const ymd = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    expect((await listReminderCandidates(db.read))[0]?.lastProgressDate).toBe(ymd);
  });

  it('cannot switch to counting once time is recorded; a switch with no history stops the timer', async () => {
    const c = await study();
    await startTimer(db, c.id, ms(2026, 10, 11, 9));
    const draft = {
      title: 'Study',
      mode: 'amount' as const,
      target: 60,
      unit: 'pages',
      period: 'daily' as const,
    };
    const switched = await updateCounter(db, c.id, { ...draft, measure: 'count' });
    expect(switched).toMatchObject({ measure: 'count', unit: 'pages', timerStartedAt: null });
    await recordProgress(db, { counterId: c.id, value: 5 }, ms(2026, 10, 11, 10));
    await expect(updateCounter(db, c.id, { ...draft, measure: 'time' })).rejects.toMatchObject({
      code: 'mode_locked',
    });
  });
});

describe('v6 → v7 migration', () => {
  it('adds the timer columns and keeps every Counter counting', async () => {
    const { dir, file } = tempDbFile();
    const conn = nodeConnection(file);
    conn.raw.exec(SCHEMA_V4);
    conn.raw.exec(SCHEMA_V5_STEP);
    conn.raw.exec(SCHEMA_V6_STEP);
    conn.raw
      .exec(`INSERT INTO counters (id, title, mode, target, unit, period, anchor_date, created_at, updated_at)
      VALUES ('c1', 'Reading', 'amount', 30, 'pages', 'daily', '2026-10-01', 1, 1);
      INSERT INTO entries (id, counter_id, value, logged_at, local_date, timezone_offset_minutes, created_at)
      VALUES ('e1', 'c1', 12, 1, '2026-10-01', 0, 1);
      PRAGMA user_version = 6;`);
    const res = await migrateDatabase(conn, logger);
    expect(res).toMatchObject({ from: 6, to: SCHEMA_VERSION });
    expect(conn.raw.prepare('SELECT measure, timer_started_at FROM counters').get()).toEqual({
      measure: 'count',
      timer_started_at: null,
    });
    expect(conn.raw.prepare('SELECT value FROM entries').get()).toEqual({ value: 12 });
    await conn.close();
    const reopened = await openTestDb({ dir, file });
    await reopened.dispose();
  });
});

describe('running timers for the Live Activity (D-044)', () => {
  it('lists only active timer Counters whose timer is running, oldest first', async () => {
    const a = await study();
    const b = await study();
    const idle = await study();
    const paused = await study();
    await startTimer(db, b.id, CREATED + 1_000);
    await startTimer(db, a.id, CREATED + 2_000);
    await startTimer(db, paused.id, CREATED + 3_000);
    await setCounterStatus(db, paused.id, 'archived');

    expect(await runningTimers(db.read)).toEqual([
      { counterId: b.id, title: 'Study', startedAt: CREATED + 1_000 },
      { counterId: a.id, title: 'Study', startedAt: CREATED + 2_000 },
    ]);
    expect((await runningTimers(db.read)).map((t) => t.counterId)).not.toContain(idle.id);
  });

  it('drops a timer once it is stopped or discarded', async () => {
    const a = await study();
    const b = await study();
    await startTimer(db, a.id, CREATED);
    await startTimer(db, b.id, CREATED);
    await stopTimer(db, a.id, CREATED + 30 * 60_000);
    await discardTimer(db, b.id);
    expect(await runningTimers(db.read)).toEqual([]);
  });
});
