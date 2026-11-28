import { createCounter, setCounterStatus } from '../repositories/counterRepository';
import { recordProgress, updateEntry } from '../repositories/progressRepository';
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

const make = (mode: 'tap' | 'amount') =>
  createCounter(
    db,
    { title: 'Push-ups', mode, goal: 'total', target: 10, unit: 'reps', period: 'daily' },
    CREATED,
  );

const entry = (id: string) =>
  db.read.get<{ value: number; note: string | null; local_date: string; logged_at: number }>(
    'SELECT value, note, local_date, logged_at FROM entries WHERE id = ?',
    [id],
  );

const dayTotal = async (counterId: string, key: string) =>
  (await getCounterDetail(db.read, counterId, TODAY))?.recent.find((p) => p.key === key)?.total;

describe('editing an entry', () => {
  it('changes the amount and note in place', async () => {
    const c = await make('amount');
    const r = await recordProgress(db, { counterId: c.id, value: 4, note: 'warm-up' }, NOW);
    const out = await updateEntry(db, { entryId: r.entryId, value: 12, note: '  full set ' }, NOW);
    expect(out).toMatchObject({ counterId: c.id, from: TODAY, to: TODAY });
    expect(await entry(r.entryId)).toMatchObject({ value: 12, note: 'full set' });
    expect((await getCounterDetail(db.read, c.id, TODAY))?.currentTotal).toBe(12);

    await updateEntry(db, { entryId: r.entryId, note: '' }, NOW);
    expect((await entry(r.entryId))?.note).toBeNull();
  });

  it('moves an entry to another day, keeping its time of day', async () => {
    const c = await make('amount');
    const r = await recordProgress(
      db,
      { counterId: c.id, value: 5, loggedAt: ms(2026, 10, 9, 18, 30) },
      NOW,
    );
    const out = await updateEntry(db, { entryId: r.entryId, localDate: '2026-10-07' }, NOW);
    expect(out).toMatchObject({ from: '2026-10-09', to: '2026-10-07' });
    const row = await entry(r.entryId);
    expect(row?.local_date).toBe('2026-10-07');
    expect(new Date(row!.logged_at).getHours()).toBe(18);
    expect(new Date(row!.logged_at).getMinutes()).toBe(30);
    expect(await dayTotal(c.id, '2026-10-09')).toBe(0);
    expect(await dayTotal(c.id, '2026-10-07')).toBe(5);
  });

  it('moving to today never puts the entry in the future', async () => {
    const c = await make('amount');
    const r = await recordProgress(
      db,
      { counterId: c.id, value: 5, loggedAt: ms(2026, 10, 9, 21) },
      NOW,
    );
    await updateEntry(db, { entryId: r.entryId, localDate: TODAY }, NOW);
    const row = await entry(r.entryId);
    expect(row).toMatchObject({ local_date: TODAY, logged_at: NOW });
  });

  it('refuses bad values and days outside the Counter’s life', async () => {
    const c = await make('amount');
    const r = await recordProgress(db, { counterId: c.id, value: 4 }, NOW);
    for (const edit of [
      { value: 0 },
      { value: -3 },
      { note: 'x'.repeat(161) },
      { localDate: '2026-09-30' },
      { localDate: '2026-10-12' },
      { localDate: 'nope' },
    ]) {
      await expect(updateEntry(db, { entryId: r.entryId, ...edit }, NOW)).rejects.toMatchObject({
        code: 'validation',
      });
    }
    expect(await entry(r.entryId)).toMatchObject({ value: 4, local_date: TODAY });
  });

  it('keeps a tap a single +1 and only moves its day', async () => {
    const c = await make('tap');
    const r = await recordProgress(db, { counterId: c.id, value: 1 }, NOW);
    await updateEntry(
      db,
      { entryId: r.entryId, value: 9, note: 'no', localDate: '2026-10-10' },
      NOW,
    );
    expect(await entry(r.entryId)).toMatchObject({
      value: 1,
      note: null,
      local_date: '2026-10-10',
    });
  });

  it('is allowed for archived Counters, like deletion', async () => {
    const c = await make('amount');
    const r = await recordProgress(db, { counterId: c.id, value: 4 }, NOW);
    await setCounterStatus(db, c.id, 'archived', NOW);
    await updateEntry(db, { entryId: r.entryId, value: 6 }, NOW);
    expect((await entry(r.entryId))?.value).toBe(6);
  });

  it('reports an entry that is already gone', async () => {
    await expect(updateEntry(db, { entryId: 'missing', value: 1 }, NOW)).rejects.toMatchObject({
      code: 'entry_not_found',
    });
  });

  it('moves the progress of a task that follows the Counter', async () => {
    const c = await make('amount');
    await createTask(
      db,
      '2026-10-10',
      { title: 'Push-ups', target: 10, unit: '', counterId: c.id },
      ms(2026, 10, 10, 8),
    );
    const r = await recordProgress(
      db,
      { counterId: c.id, value: 10, loggedAt: ms(2026, 10, 9, 12) },
      NOW,
    );
    expect((await getTaskDay(db.read, '2026-10-10')).tasks[0]).toMatchObject({ progress: 0 });
    await updateEntry(db, { entryId: r.entryId, localDate: '2026-10-10' }, NOW);
    expect((await getTaskDay(db.read, '2026-10-10')).tasks[0]).toMatchObject({
      progress: 10,
      done: true,
    });
  });
});
