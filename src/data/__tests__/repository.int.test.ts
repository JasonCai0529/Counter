import {
  createCounter,
  deleteCounter,
  reorderActiveCounters,
  setCounterStatus,
  updateCounter,
} from '../repositories/counterRepository';
import { deleteEntry, recordProgress } from '../repositories/progressRepository';
import { removeReward, saveReward } from '../repositories/rewardRepository';
import { listReminderCandidates, saveReminder } from '../repositories/reminderRepository';
import { getCounterDetail } from '../queries/counterQueries';
import { getDashboard } from '../queries/dashboardQueries';
import { ms } from './fixtures';
import { openTestDb, type TestDb } from './nodeSqlite';

const T0 = ms(2026, 10, 11, 9);
const TODAY = '2026-10-11';
let db: TestDb;

beforeEach(async () => {
  db = await openTestDb();
});
afterEach(async () => {
  await db.dispose();
});

const tapCounter = (target: number | null = 20, title = 'Gym') =>
  createCounter(db, { title, mode: 'tap', target, unit: 'sessions', period: 'daily' }, T0);

describe('counters', () => {
  it('creates with trimmed title and local anchor date; rejects blank titles', async () => {
    const c = await createCounter(
      db,
      { title: '  Read  ', mode: 'amount', target: null, unit: 'pages', period: 'lifetime' },
      T0,
    );
    expect(c).toMatchObject({ title: 'Read', anchorDate: TODAY, status: 'active', target: null });
    await expect(
      createCounter(db, { title: '   ', mode: 'tap', target: null, unit: '', period: 'daily' }, T0),
    ).rejects.toMatchObject({ code: 'validation' });
  });

  it('never changes the anchor on edit and locks mode once history exists', async () => {
    const c = await tapCounter();
    const later = T0 + 5 * 86_400_000;
    const edited = await updateCounter(
      db,
      c.id,
      { title: 'Gym!', mode: 'amount', target: 10, unit: '', period: 'weekly' },
      later,
    );
    expect(edited).toMatchObject({ mode: 'amount', anchorDate: TODAY, period: 'weekly' });
    await recordProgress(db, { counterId: c.id, value: 2 }, later);
    await expect(
      updateCounter(
        db,
        c.id,
        { title: 'Gym!', mode: 'tap', target: 10, unit: '', period: 'weekly' },
        later,
      ),
    ).rejects.toMatchObject({ code: 'mode_locked' });
    const target = await updateCounter(
      db,
      c.id,
      { title: 'Gym!', mode: 'amount', target: 50, unit: 'min', period: 'monthly' },
      later,
    );
    expect(target.anchorDate).toBe(TODAY);
    expect(await db.read.get<{ n: number }>('SELECT COUNT(*) AS n FROM entries')).toEqual({ n: 1 });
  });

  it('persists manual order across restart', async () => {
    const a = await tapCounter(null, 'A');
    const b = await tapCounter(null, 'B');
    const c = await tapCounter(null, 'C');
    await reorderActiveCounters(db, [a.id, c.id, b.id]);
    db = await db.reopen();
    const dash = await getDashboard(db.read, TODAY);
    expect(dash.counters.map((x) => x.counter.title)).toEqual(['A', 'C', 'B']);
  });

  it('archive/complete/restore preserve history and stop reminder eligibility', async () => {
    const c = await tapCounter();
    await recordProgress(db, { counterId: c.id, value: 1 }, T0);
    await saveReminder(db, c.id, { enabled: true, timeMinutes: 1200 });
    await setCounterStatus(db, c.id, 'archived', T0);
    expect((await listReminderCandidates(db.read))[0]).toMatchObject({ active: false });
    await expect(recordProgress(db, { counterId: c.id, value: 1 }, T0)).rejects.toMatchObject({
      code: 'counter_inactive',
    });
    const completed = await setCounterStatus(db, c.id, 'completed', T0);
    expect(completed).toMatchObject({ status: 'completed', archivedAt: null });
    const reopened = await setCounterStatus(db, c.id, 'active', T0);
    expect(reopened).toMatchObject({ status: 'active', completedAt: null, archivedAt: null });
    expect((await getCounterDetail(db.read, c.id, TODAY))!.currentTotal).toBe(1);
    expect((await listReminderCandidates(db.read))[0]).toMatchObject({
      active: true,
      lastProgressDate: TODAY,
    });
  });

  it('deleting one counter cascades only its own data', async () => {
    const a = await tapCounter(null, 'A');
    const b = await tapCounter(null, 'B');
    for (let i = 0; i < 3; i++) await recordProgress(db, { counterId: a.id, value: 1 }, T0);
    await recordProgress(db, { counterId: b.id, value: 1 }, T0);
    await saveReward(db, {
      counterId: a.id,
      kind: 'audio',
      relativePath: 'x',
      originalName: 'x',
      bytes: 1,
      durationMs: 1,
      clip: null,
      addedAt: 1,
      updatedAt: 1,
    });
    await saveReminder(db, a.id, { enabled: true, timeMinutes: 60 });
    await deleteCounter(db, a.id);
    expect(await db.read.all('SELECT counter_id FROM entries')).toEqual([{ counter_id: b.id }]);
    expect(await db.read.get('SELECT * FROM counter_rewards')).toBeNull();
    expect(await db.read.get('SELECT * FROM counter_reminders')).toBeNull();
  });
});

describe('progress', () => {
  it('records taps as value 1 and reports exactly one crossing', async () => {
    const c = await tapCounter(3);
    const outcomes = [];
    for (let i = 0; i < 5; i++)
      outcomes.push(await recordProgress(db, { counterId: c.id, value: 99 }, T0 + i));
    expect(outcomes.map((o) => [o.before, o.after, o.ceremony])).toEqual([
      [0, 1, false],
      [1, 2, false],
      [2, 3, true],
      [3, 4, false],
      [4, 5, false],
    ]);
  });

  it('rapid-write stress: 100 concurrent taps all persist, totals match', async () => {
    const c = await tapCounter(10);
    const results = await Promise.all(
      Array.from({ length: 100 }, (_, i) =>
        recordProgress(db, { counterId: c.id, value: 1 }, T0 + i),
      ),
    );
    expect(new Set(results.map((r) => r.entryId)).size).toBe(100);
    expect(results.filter((r) => r.ceremony)).toHaveLength(1);
    expect(results.map((r) => r.after)).toEqual(Array.from({ length: 100 }, (_, i) => i + 1));
    expect((await getCounterDetail(db.read, c.id, TODAY))!.currentTotal).toBe(100);
  });

  it('crossing race: 18 → two rapid +1 with target 20 crosses exactly once', async () => {
    const c = await tapCounter(20);
    for (let i = 0; i < 18; i++) await recordProgress(db, { counterId: c.id, value: 1 }, T0);
    const [a, b] = await Promise.all([
      recordProgress(db, { counterId: c.id, value: 1 }, T0 + 1),
      recordProgress(db, { counterId: c.id, value: 1 }, T0 + 2),
    ]);
    expect([a.before, a.after, a.ceremony]).toEqual([18, 19, false]);
    expect([b.before, b.after, b.ceremony]).toEqual([19, 20, true]);
  });

  it('undo deletes the real entry and allows re-crossing', async () => {
    const c = await tapCounter(2);
    await recordProgress(db, { counterId: c.id, value: 1 }, T0);
    const cross = await recordProgress(db, { counterId: c.id, value: 1 }, T0);
    expect(cross.ceremony).toBe(true);
    const undone = await deleteEntry(db, cross.entryId);
    expect(undone).toMatchObject({ entryId: cross.entryId, value: 1 });
    expect(await deleteEntry(db, cross.entryId)).toBeNull();
    expect((await getCounterDetail(db.read, c.id, TODAY))!.currentTotal).toBe(1);
    expect((await recordProgress(db, { counterId: c.id, value: 1 }, T0)).ceremony).toBe(true);
  });

  it('amount entries carry notes and validate values', async () => {
    const c = await createCounter(
      db,
      { title: 'Snooker', mode: 'amount', target: 120, unit: 'min', period: 'daily' },
      T0,
    );
    const r = await recordProgress(
      db,
      { counterId: c.id, value: 60, note: '  Long-pot practice ' },
      T0,
    );
    const row = await db.read.get<{ note: string; value: number }>(
      'SELECT note, value FROM entries WHERE id = ?',
      [r.entryId],
    );
    expect(row).toEqual({ note: 'Long-pot practice', value: 60 });
    await expect(recordProgress(db, { counterId: c.id, value: 0 }, T0)).rejects.toMatchObject({
      code: 'validation',
    });
    await expect(recordProgress(db, { counterId: c.id, value: -5 }, T0)).rejects.toMatchObject({
      code: 'validation',
    });
    await expect(
      recordProgress(db, { counterId: c.id, value: 1, note: 'x'.repeat(161) }, T0),
    ).rejects.toMatchObject({ code: 'validation' });
    const empty = await recordProgress(db, { counterId: c.id, value: 1, note: '   ' }, T0);
    expect(await db.read.get('SELECT note FROM entries WHERE id = ?', [empty.entryId])).toEqual({
      note: null,
    });
  });

  it('retrospective entries land on their own day and never trigger CEREMONY for a past period', async () => {
    const c = await createCounter(
      db,
      { title: 'Run', mode: 'amount', target: 5, unit: 'km', period: 'daily' },
      T0,
    );
    const tomorrow = T0 + 86_400_000;
    const yesterdayEntry = await recordProgress(
      db,
      { counterId: c.id, value: 10, loggedAt: T0 + 3_600_000 },
      tomorrow,
    );
    expect(yesterdayEntry).toMatchObject({
      localDate: TODAY,
      inCurrentPeriod: false,
      ceremony: false,
      before: 0,
      after: 10,
    });
    expect((await getCounterDetail(db.read, c.id, '2026-10-12'))!.currentTotal).toBe(0);
    await expect(
      recordProgress(db, { counterId: c.id, value: 1, loggedAt: tomorrow + 3_600_000 }, tomorrow),
    ).rejects.toMatchObject({ code: 'validation' });
    await expect(
      recordProgress(db, { counterId: c.id, value: 1, loggedAt: T0 - 86_400_000 }, tomorrow),
    ).rejects.toMatchObject({ code: 'validation' });
  });

  it('daily rollover keeps yesterday and starts today at zero', async () => {
    const c = await tapCounter(5);
    await recordProgress(db, { counterId: c.id, value: 1 }, T0);
    const next = T0 + 86_400_000;
    expect((await getCounterDetail(db.read, c.id, '2026-10-12'))!.currentTotal).toBe(0);
    expect((await getCounterDetail(db.read, c.id, '2026-10-12'))!.entryCount).toBe(1);
    expect((await recordProgress(db, { counterId: c.id, value: 1 }, next)).before).toBe(0);
  });

  it('lifetime counters never reset', async () => {
    const c = await createCounter(
      db,
      { title: 'Books', mode: 'tap', target: 3, unit: '', period: 'lifetime' },
      T0,
    );
    await recordProgress(db, { counterId: c.id, value: 1 }, T0);
    await recordProgress(db, { counterId: c.id, value: 1 }, T0 + 40 * 86_400_000);
    const r = await recordProgress(db, { counterId: c.id, value: 1 }, T0 + 400 * 86_400_000);
    expect(r).toMatchObject({ before: 2, after: 3, ceremony: true });
  });

  it('targetless counters never cross', async () => {
    const c = await tapCounter(null);
    const rs = await Promise.all(
      Array.from({ length: 30 }, () => recordProgress(db, { counterId: c.id, value: 1 }, T0)),
    );
    expect(rs.some((r) => r.ceremony)).toBe(false);
  });

  it('a failed write leaves no partial row', async () => {
    const c = await tapCounter(5);
    await expect(recordProgress(db, { counterId: 'missing', value: 1 }, T0)).rejects.toMatchObject({
      code: 'counter_not_found',
    });
    await recordProgress(db, { counterId: c.id, value: 1 }, T0);
    expect(await db.read.get<{ n: number }>('SELECT COUNT(*) AS n FROM entries')).toEqual({ n: 1 });
  });
});

describe('rewards', () => {
  it('replaces and returns the previous reward', async () => {
    const c = await tapCounter();
    const base = {
      counterId: c.id,
      kind: 'video' as const,
      originalName: 'a',
      bytes: 10,
      durationMs: 1000,
      clip: null,
      addedAt: 1,
      updatedAt: 1,
    };
    expect(await saveReward(db, { ...base, relativePath: 'counters/x/reward/1.mp4' })).toBeNull();
    expect(
      (await saveReward(db, { ...base, relativePath: 'counters/x/reward/2.mp4' }))!.relativePath,
    ).toBe('counters/x/reward/1.mp4');
    expect((await removeReward(db, c.id))!.relativePath).toBe('counters/x/reward/2.mp4');
    expect(await removeReward(db, c.id)).toBeNull();
  });
});
