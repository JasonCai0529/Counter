import { periodBounds } from '../../domain/period/periods';
import { createCounter, setCounterStatus } from '../repositories/counterRepository';
import { deleteEntry, recordProgress } from '../repositories/progressRepository';
import { getDashboard, getRecentActivity } from '../queries/dashboardQueries';
import type { ActivityPage, EntryCursor } from '../queries/readModels';
import { getEntriesPage, getPeriodHistory } from '../queries/historyQueries';
import { listPastCounters } from '../queries/pastQueries';
import { getStatistics } from '../queries/statisticsQueries';
import { ms } from './fixtures';
import { openTestDb, type TestDb } from './nodeSqlite';

const T0 = ms(2026, 10, 1, 9);
const DAY = 86_400_000;
let db: TestDb;
beforeEach(async () => {
  db = await openTestDb();
});
afterEach(async () => {
  await db.dispose();
});

describe('dashboard', () => {
  it('summarises with semantically compatible metrics only', async () => {
    const gym = await createCounter(
      db,
      { title: 'Gym', mode: 'tap', target: 2, unit: 'sessions', period: 'daily' },
      T0,
    );
    const study = await createCounter(
      db,
      { title: 'Study', mode: 'amount', target: null, unit: 'questions', period: 'weekly' },
      T0,
    );
    const books = await createCounter(
      db,
      { title: 'Books', mode: 'tap', target: 100, unit: '', period: 'lifetime' },
      T0,
    );
    const old = await createCounter(
      db,
      { title: 'Old', mode: 'tap', target: null, unit: '', period: 'daily' },
      T0,
    );
    await setCounterStatus(db, old.id, 'archived', T0);
    const now = T0 + 10 * DAY;
    await recordProgress(db, { counterId: gym.id, value: 1 }, now);
    await recordProgress(db, { counterId: gym.id, value: 1 }, now + 1);
    await recordProgress(db, { counterId: study.id, value: 25 }, now + 2);
    await recordProgress(db, { counterId: books.id, value: 1 }, T0);
    const dash = await getDashboard(db.read, '2026-10-11');
    expect(dash.summary).toEqual({
      activeCount: 3,
      progressedToday: 2,
      entriesToday: 3,
      targetsReached: 1,
      targetedCount: 2,
    });
    expect(dash.pastCount).toBe(1);
    const byTitle = Object.fromEntries(dash.counters.map((c) => [c.counter.title, c]));
    expect(byTitle.Gym).toMatchObject({ currentTotal: 2, fraction: 1, targetReached: true });
    expect(byTitle.Study).toMatchObject({ currentTotal: 25, fraction: null });
    expect(byTitle.Books).toMatchObject({ currentTotal: 1, fraction: 0.01 });
    expect(byTitle.Gym!.recent).toHaveLength(7);
    const activity = await getRecentActivity(db.read);
    expect(activity.items.map((a) => a.title)).toEqual(['Study', 'Gym', 'Gym', 'Books']);
    expect(activity.nextCursor).toBeNull();
    expect(dash.latestActivity).toEqual(activity.items[0]);
  });

  it('pages activity to the very first entry, without gaps or repeats', async () => {
    const make = (title: string) =>
      createCounter(db, { title, mode: 'tap', target: null, unit: '', period: 'daily' }, T0);
    const [a, b, old] = [await make('A'), await make('B'), await make('Old')];
    // 100 entries across two Counters, several sharing a moment across page ends.
    for (let i = 0; i < 100; i++)
      await recordProgress(
        db,
        { counterId: i % 2 ? a.id : b.id, value: 1 },
        T0 + Math.floor(i / 7) * 60_000,
      );
    await recordProgress(db, { counterId: old.id, value: 1 }, T0);
    await setCounterStatus(db, old.id, 'archived', T0);

    const seen: { id: string; at: number }[] = [];
    let cursor: EntryCursor | null = null;
    let pages = 0;
    do {
      const page: ActivityPage = await getRecentActivity(db.read, cursor);
      seen.push(...page.items.map((i) => ({ id: i.entryId, at: i.loggedAt })));
      cursor = page.nextCursor;
      pages += 1;
    } while (cursor);
    expect(pages).toBe(4); // 30 + 30 + 30 + 10
    expect(seen).toHaveLength(100); // the archived Counter's entry stays out
    expect(new Set(seen.map((s) => s.id)).size).toBe(100);
    expect(seen.map((s) => s.at)).toEqual(seen.map((s) => s.at).sort((x, y) => y - x));
  });

  it('shows the empty state model with no counters', async () => {
    const dash = await getDashboard(db.read, '2026-10-11');
    expect(dash.counters).toEqual([]);
    expect(dash.summary.activeCount).toBe(0);
  });
});

describe('history', () => {
  it('pages period summaries, newest first, with zero periods', async () => {
    const c = await createCounter(
      db,
      { title: 'Q', mode: 'amount', target: 40, unit: 'questions', period: 'weekly' },
      T0,
    );
    await recordProgress(db, { counterId: c.id, value: 41 }, T0 + DAY);
    await recordProgress(db, { counterId: c.id, value: 24 }, T0 + 15 * DAY);
    const page = await getPeriodHistory(db.read, c, '2026-10-29', 0, 2);
    expect(page.periods.map((p) => [p.key, p.total, p.hit, p.isCurrent])).toEqual([
      ['2026-10-29', 0, false, true],
      ['2026-10-22', 0, false, false],
    ]);
    expect(page.hasMore).toBe(true);
    const rest = await getPeriodHistory(db.read, c, '2026-10-29', page.nextOffset, 10);
    expect(rest.periods.map((p) => [p.key, p.total, p.hit])).toEqual([
      ['2026-10-15', 24, false],
      ['2026-10-08', 0, false],
      ['2026-10-01', 41, true],
    ]);
    expect(rest.hasMore).toBe(false);
  });

  it('keyset pagination has no gaps or duplicates with equal timestamps', async () => {
    const c = await createCounter(
      db,
      { title: 'T', mode: 'tap', target: null, unit: '', period: 'lifetime' },
      T0,
    );
    const ids = new Set<string>();
    for (let i = 0; i < 137; i++)
      ids.add(
        (await recordProgress(db, { counterId: c.id, value: 1 }, T0 + Math.floor(i / 10))).entryId,
      );
    const seen: string[] = [];
    let cursor = null;
    do {
      const page = await getEntriesPage(db.read, c.id, { cursor, limit: 20 });
      seen.push(...page.entries.map((e) => e.id));
      cursor = page.nextCursor;
    } while (cursor);
    expect(seen).toHaveLength(137);
    expect(new Set(seen)).toEqual(ids);
  });

  it('limits entries to one period and reflects deletions everywhere', async () => {
    const c = await createCounter(
      db,
      { title: 'D', mode: 'tap', target: 2, unit: '', period: 'daily' },
      T0,
    );
    const a = await recordProgress(db, { counterId: c.id, value: 1 }, T0);
    await recordProgress(db, { counterId: c.id, value: 1 }, T0 + 1);
    await recordProgress(db, { counterId: c.id, value: 1 }, T0 + DAY);
    const day0 = periodBounds('daily', '2026-10-01', 0);
    expect((await getEntriesPage(db.read, c.id, { window: day0 })).entries).toHaveLength(2);
    let stats = await getStatistics(db.read, c, '2026-10-02');
    expect(stats).toMatchObject({ lifetimeTotal: 3, entryCount: 3, activeDays: 2, targetHits: 1 });
    await deleteEntry(db, a.entryId);
    stats = await getStatistics(db.read, c, '2026-10-02');
    expect(stats).toMatchObject({
      lifetimeTotal: 2,
      entryCount: 2,
      activeDays: 2,
      targetHits: 0,
      targetHitRate: 0,
    });
  });
});

describe('time zones', () => {
  it('records the device offset at logging time', async () => {
    // Test runs pin TZ=America/New_York (see jest configs): October is EDT.
    const t0 = new Date(2026, 9, 1, 9).getTime();
    const c = await createCounter(
      db,
      { title: 'Trip', mode: 'tap', target: null, unit: '', period: 'daily' },
      t0,
    );
    const r = await recordProgress(
      db,
      { counterId: c.id, value: 1 },
      new Date(2026, 9, 1, 23, 30).getTime(),
    );
    expect(r.localDate).toBe('2026-10-01');
    const row = await db.read.get<{ timezone_offset_minutes: number }>(
      'SELECT timezone_offset_minutes FROM entries',
    );
    expect(row!.timezone_offset_minutes).toBe(-240);
  });

  it('historical local-day grouping is stable after travel', async () => {
    const t0 = new Date(2026, 9, 1, 9).getTime();
    const c = await createCounter(
      db,
      { title: 'Trip', mode: 'tap', target: 1, unit: '', period: 'daily' },
      t0,
    );
    // Logged at 23:30 on Oct 1 in Tokyo (+9h) — in the current zone that same
    // instant is Oct 1 10:30, but in a zone further east it would be Oct 2.
    // Grouping must follow the stored local_date, never re-derive it.
    const instant = Date.UTC(2026, 9, 1, 14, 30);
    await db.writeConnection.run(
      `INSERT INTO entries (id, counter_id, value, note, logged_at, local_date, timezone_offset_minutes, created_at)
       VALUES ('travel', ?, 1, NULL, ?, '2026-10-02', 540, ?)`,
      [c.id, instant, instant],
    );
    const stats = await getStatistics(db.read, c, '2026-10-03');
    expect(stats.firstEntryDate).toBe('2026-10-02');
    const page = await getPeriodHistory(db.read, c, '2026-10-03');
    expect(page.periods.find((p) => p.key === '2026-10-02')).toMatchObject({ total: 1, hit: true });
    expect(page.periods.find((p) => p.key === '2026-10-01')).toMatchObject({ total: 0 });
  });
});

describe('past counters', () => {
  it('lists completed and archived with preserved history', async () => {
    const c = await createCounter(
      db,
      { title: 'Done', mode: 'tap', target: null, unit: '', period: 'daily' },
      T0,
    );
    await recordProgress(db, { counterId: c.id, value: 1 }, T0);
    await setCounterStatus(db, c.id, 'completed', T0 + 5);
    const past = await listPastCounters(db.read);
    expect(past).toHaveLength(1);
    expect(past[0]).toMatchObject({
      lifetimeTotal: 1,
      entryCount: 1,
      lastActiveDate: '2026-10-01',
    });
    expect(past[0]!.counter.status).toBe('completed');
  });
});
