import { createCounter, setCounterStatus } from '../repositories/counterRepository';
import {
  deleteEntries,
  recordPastProgress,
  recordProgress,
} from '../repositories/progressRepository';
import { getCounterDetail } from '../queries/counterQueries';
import { getTaskDay } from '../queries/taskQueries';
import { createTask } from '../repositories/taskRepository';
import { ms } from './fixtures';
import { openTestDb, type TestDb } from './nodeSqlite';

// Created on 1 Oct; "now" is 11 Oct, 9:00.
const CREATED = ms(2026, 10, 1, 9);
const NOW = ms(2026, 10, 11, 9);
const TODAY = '2026-10-11';
let db: TestDb;

beforeEach(async () => {
  db = await openTestDb();
});
afterEach(async () => {
  await db.dispose();
});

const make = (
  mode: 'tap' | 'amount',
  period: 'daily' | 'weekly' | 'lifetime' = 'daily',
  goal: 'total' | 'single' = 'total',
) =>
  createCounter(db, { title: 'Push-ups', mode, goal, target: 10, unit: 'reps', period }, CREATED);

describe('logging for an earlier day', () => {
  it('fills that day quietly and leaves today alone', async () => {
    const c = await make('amount');
    await recordProgress(db, { counterId: c.id, value: 3 }, NOW);
    const r = await recordPastProgress(
      db,
      { counterId: c.id, localDate: '2026-10-09', value: 12, note: ' late ' },
      NOW,
    );
    expect(r).toMatchObject({ before: 0, after: 12, localDate: '2026-10-09' });
    expect(r.entryIds).toHaveLength(1);

    const detail = await getCounterDetail(db.read, c.id, TODAY);
    expect(detail?.currentTotal).toBe(3);
    expect(detail?.recent.find((p) => p.key === '2026-10-09')?.total).toBe(12);
    const row = await db.read.get<{ note: string; local_date: string; logged_at: number }>(
      'SELECT note, local_date, logged_at FROM entries WHERE id = ?',
      [r.entryIds[0]!],
    );
    expect(row).toMatchObject({ note: 'late', local_date: '2026-10-09' });
    expect(new Date(row!.logged_at).getHours()).toBe(12);
  });

  it('records each tap as its own +1 and undoes them together', async () => {
    const c = await make('tap');
    const r = await recordPastProgress(
      db,
      { counterId: c.id, localDate: '2026-10-10', value: 4 },
      NOW,
    );
    expect(r).toMatchObject({ before: 0, after: 4 });
    const rows = await db.read.all<{ value: number }>(
      'SELECT value FROM entries WHERE counter_id = ?',
      [c.id],
    );
    expect(rows.map((x) => x.value)).toEqual([1, 1, 1, 1]);
    expect(await deleteEntries(db, r.entryIds)).toBe(4);
    expect(await deleteEntries(db, r.entryIds)).toBe(0); // double Undo is harmless
    const detail = await getCounterDetail(db.read, c.id, TODAY);
    expect(detail?.recent.find((p) => p.key === '2026-10-10')?.total).toBe(0);
  });

  it('rejects fractional or oversized tap counts', async () => {
    const c = await make('tap');
    for (const value of [0, 1.5, 501]) {
      await expect(
        recordPastProgress(db, { counterId: c.id, localDate: '2026-10-10', value }, NOW),
      ).rejects.toMatchObject({ code: 'validation' });
    }
  });

  it('refuses today, the future and days before the Counter existed', async () => {
    const c = await make('amount');
    for (const localDate of [TODAY, '2026-10-12', '2026-09-30', 'nope']) {
      await expect(
        recordPastProgress(db, { counterId: c.id, localDate, value: 1 }, NOW),
      ).rejects.toMatchObject({ code: 'validation' });
    }
  });

  it('refuses any day inside the current week or a lifetime Counter', async () => {
    // Weekly from Thu 1 Oct: the current week is 8–14 Oct.
    const weekly = await make('amount', 'weekly');
    await expect(
      recordPastProgress(db, { counterId: weekly.id, localDate: '2026-10-09', value: 1 }, NOW),
    ).rejects.toMatchObject({ code: 'validation' });
    const ok = await recordPastProgress(
      db,
      { counterId: weekly.id, localDate: '2026-10-03', value: 5 },
      NOW,
    );
    expect(ok.window).toMatchObject({ start: '2026-10-01', end: '2026-10-08' });

    const lifetime = await make('amount', 'lifetime');
    await expect(
      recordPastProgress(db, { counterId: lifetime.id, localDate: '2026-10-05', value: 1 }, NOW),
    ).rejects.toMatchObject({ code: 'validation' });
  });

  it('measures one-go days by their best attempt', async () => {
    const c = await make('amount', 'daily', 'single');
    await recordPastProgress(db, { counterId: c.id, localDate: '2026-10-08', value: 7 }, NOW);
    const r = await recordPastProgress(
      db,
      { counterId: c.id, localDate: '2026-10-08', value: 4 },
      NOW,
    );
    expect(r).toMatchObject({ before: 7, after: 7 });
  });

  it('is refused for inactive Counters', async () => {
    const c = await make('amount');
    await setCounterStatus(db, c.id, 'archived', NOW);
    await expect(
      recordPastProgress(db, { counterId: c.id, localDate: '2026-10-08', value: 1 }, NOW),
    ).rejects.toMatchObject({ code: 'counter_inactive' });
  });

  it('counts toward a task that followed the Counter that day', async () => {
    const c = await make('amount');
    // A list planned on 10 Oct, linked to the Counter.
    const DAY10 = ms(2026, 10, 10, 8);
    await createTask(
      db,
      '2026-10-10',
      { title: 'Push-ups', target: 10, unit: '', counterId: c.id },
      DAY10,
    );
    await recordPastProgress(db, { counterId: c.id, localDate: '2026-10-10', value: 10 }, NOW);
    const day = await getTaskDay(db.read, '2026-10-10');
    expect(day.tasks[0]).toMatchObject({ progress: 10, done: true });
  });
});
