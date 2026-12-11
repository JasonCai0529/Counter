import { computeStatistics, groupStarts } from '../statistics/statistics';
import { summarizePeriods } from '../statistics/periodSummaries';

const agg = (date: string, total: number, count = 1) => ({ date, total, count });

describe('period summaries', () => {
  it('keeps zero periods and orders newest first', () => {
    const rows = summarizePeriods(
      { period: 'daily', anchorDate: '2026-10-01', target: 10 },
      [agg('2026-10-01', 12, 3), agg('2026-10-03', 4, 2)],
      '2026-10-04',
    );
    expect(rows.map((r) => [r.key, r.total, r.hit, r.isCurrent])).toEqual([
      ['2026-10-04', 0, false, true],
      ['2026-10-03', 4, false, false],
      ['2026-10-02', 0, false, false],
      ['2026-10-01', 12, true, false],
    ]);
  });

  it('buckets daily aggregates into anchored weeks', () => {
    const rows = summarizePeriods(
      { period: 'weekly', anchorDate: '2026-09-23', target: null },
      [agg('2026-09-23', 1), agg('2026-09-29', 2), agg('2026-09-30', 4), agg('2026-10-06', 8)],
      '2026-10-08',
    );
    expect(rows.map((r) => [r.key, r.total, r.activeDays, r.hit])).toEqual([
      ['2026-10-07', 0, 0, null],
      ['2026-09-30', 12, 2, null],
      ['2026-09-23', 3, 2, null],
    ]);
  });
});

describe('statistics', () => {
  it('excludes the unfinished current period from misses and averages', () => {
    const stats = computeStatistics(
      { period: 'daily', anchorDate: '2026-10-01', target: 10 },
      [agg('2026-10-01', 10, 10), agg('2026-10-02', 6, 6), agg('2026-10-03', 3, 3)],
      '2026-10-03',
    );
    expect(stats.currentTotal).toBe(3);
    expect(stats.lifetimeTotal).toBe(19);
    expect(stats.entryCount).toBe(19);
    expect(stats.activeDays).toBe(3);
    expect(stats.completedPeriods).toBe(2);
    expect(stats.averagePerCompletedPeriod).toBe(8);
    expect(stats.targetHits).toBe(1);
    expect(stats.targetEvaluatedPeriods).toBe(2);
    expect(stats.targetHitRate).toBe(0.5);
    expect(stats.bestPeriod?.total).toBe(10);
    expect(stats.trackingDays).toBe(3);
  });

  it('counts the current period once it is hit', () => {
    const stats = computeStatistics(
      { period: 'daily', anchorDate: '2026-10-02', target: 5 },
      [agg('2026-10-02', 1), agg('2026-10-03', 5)],
      '2026-10-03',
    );
    expect(stats.targetHits).toBe(1);
    expect(stats.targetEvaluatedPeriods).toBe(2);
  });

  it('has no target metrics for targetless counters', () => {
    const stats = computeStatistics(
      { period: 'weekly', anchorDate: '2026-10-01', target: null },
      [agg('2026-10-01', 3)],
      '2026-10-20',
    );
    expect(stats.targetHits).toBeNull();
    expect(stats.targetHitRate).toBeNull();
  });

  it('gives lifetime counters monthly contribution bars, no fake periods', () => {
    const stats = computeStatistics(
      { period: 'lifetime', anchorDate: '2025-11-15', target: 100 },
      [agg('2025-11-20', 5), agg('2026-10-01', 7), agg('2026-10-10', 1)],
      '2026-10-11',
    );
    expect(stats.currentTotal).toBe(13);
    expect(stats.completedPeriods).toBe(0);
    expect(stats.chart.bars).toHaveLength(12);
    expect(stats.chart.bars[11]).toMatchObject({ key: '2026-10', total: 8, isCurrent: true });
    expect(stats.chart.bars[0]).toMatchObject({ key: '2025-11', total: 5 });
  });

  it('is reproducible from aggregates (pure)', () => {
    const input = [agg('2026-10-01', 2), agg('2026-10-05', 9)];
    const a = computeStatistics(
      { period: 'weekly', anchorDate: '2026-10-01', target: 4 },
      input,
      '2026-10-20',
    );
    const b = computeStatistics(
      { period: 'weekly', anchorDate: '2026-10-01', target: 4 },
      input,
      '2026-10-20',
    );
    expect(a).toEqual(b);
  });
});

describe('chart labels', () => {
  it('daily bars carry a weekday letter, the day, and their month', () => {
    const stats = computeStatistics(
      { period: 'daily', anchorDate: '2026-11-20', target: 3 },
      [agg('2026-11-30', 2), agg('2026-12-11', 1)],
      '2026-12-11',
    );
    const bars = stats.chart.bars;
    expect(bars).toHaveLength(14);
    const nov30 = bars.find((b) => b.key === '2026-11-30')!;
    expect([nov30.tick, nov30.label, nov30.group, nov30.readout]).toEqual([
      'M',
      '30',
      'Nov',
      'Mon Nov 30',
    ]);
    const today = bars[bars.length - 1]!;
    expect([today.tick, today.label, today.group, today.readout]).toEqual([
      'F',
      '11',
      'Dec',
      'Today, Fri Dec 11',
    ]);
    // Nov 28 – 30, then Dec 1 – 11: the month row names both.
    expect(groupStarts(bars).map((i) => bars[i]!.group)).toEqual(['Nov', 'Dec']);
  });

  it('weekly bars show the first day, and the week in full when read', () => {
    const stats = computeStatistics(
      { period: 'weekly', anchorDate: '2026-11-17', target: null },
      [],
      '2026-12-11',
    );
    const bars = stats.chart.bars;
    expect(bars.map((b) => [b.label, b.group])).toEqual([
      ['17', 'Nov'],
      ['24', 'Nov'],
      ['1', 'Dec'],
      ['8', 'Dec'],
    ]);
    expect(bars[1]!.readout).toBe('Week of Nov 24 – 30');
    expect(bars[3]!.readout).toBe('This week, Dec 8 – 14');
  });

  it('monthly and lifetime bars name the month, with the year as the group', () => {
    const monthly = computeStatistics(
      { period: 'monthly', anchorDate: '2026-10-05', target: null },
      [],
      '2026-12-11',
    ).chart.bars;
    expect(monthly.map((b) => [b.label, b.group])).toEqual([
      ['Oct', '2026'],
      ['Nov', '2026'],
      ['Dec', '2026'],
    ]);
    expect(monthly[1]!.readout).toBe('November 2026');
    const lifetime = computeStatistics(
      { period: 'lifetime', anchorDate: '2026-01-05', target: null },
      [],
      '2026-12-11',
    ).chart.bars;
    expect(lifetime[11]!.readout).toBe('This month, December 2026');
  });

  it('drops the first group name when the next one follows too closely', () => {
    const g = (group: string) => ({ group });
    expect(groupStarts([g('Nov'), g('Dec'), g('Dec'), g('Dec')])).toEqual([1]);
    expect(groupStarts([g('Nov'), g('Nov'), g('Nov'), g('Dec')])).toEqual([0, 3]);
    expect(groupStarts([g('2026')])).toEqual([0]);
  });
});
