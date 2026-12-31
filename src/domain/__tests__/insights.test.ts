import {
  computeInsights as compute,
  dayPartOf,
  type HourAggregate,
  RECENT_DAYS,
  RHYTHM_MIN_DAYS,
} from '../statistics/insights';
import { periodBounds, type PeriodWindow } from '../period/periods';

const row = (date: string, hour: number, values: number[], target: number | null = null) => ({
  date,
  hour,
  sum: values.reduce((a, b) => a + b, 0),
  best: Math.max(...values),
  count: values.length,
  hits: target == null ? 0 : values.filter((v) => v >= target).length,
});
const today = periodBounds('daily', '2026-10-01', 3); // Oct 4
const computeInsights = (rows: HourAggregate[], window: PeriodWindow, hasTarget: boolean) =>
  compute(rows, window, hasTarget, '2026-10-04');

describe('entry insights', () => {
  it('counts every attempt of a one-go Counter, not only the best', () => {
    // Push-ups, target 30: ten attempts today adding up to 102, best 21.
    const todays = [8, 9, 10, 10, 11, 12, 6, 7, 8, 21];
    const s = computeInsights(
      [row('2026-10-01', 9, [8, 12], 30), row('2026-10-04', 18, todays, 30)],
      today,
      true,
    );
    expect(s.current).toEqual({ entries: 10, sum: 102 });
    expect(s.entries).toBe(12);
    expect(s.sum).toBe(122);
    expect(s.average).toBeCloseTo(122 / 12);
    expect(s.largest).toEqual({ value: 21, date: '2026-10-04' });
    expect(s.reachedTarget).toBe(0);
  });

  it('gives each recent active day its attempts, their sum and its best, newest first', () => {
    const s = computeInsights(
      [
        row('2026-10-01', 9, [8, 12]),
        row('2026-10-03', 9, [10]),
        row('2026-10-03', 20, [7, 14]), // another hour of the same day
        row('2026-10-04', 18, [21]),
      ],
      periodBounds('weekly', '2026-10-01', 0),
      false,
    );
    expect(s.recentDays).toEqual([
      { date: '2026-10-04', entries: 1, sum: 21, best: 21 },
      { date: '2026-10-03', entries: 3, sum: 31, best: 14 },
      { date: '2026-10-01', entries: 2, sum: 20, best: 12 }, // Oct 2 had none: not listed
    ]);
    expect(s.today).toEqual({ entries: 1, sum: 21 }); // the day, not the week
    expect(s.current).toEqual({ entries: 6, sum: 72 });
  });

  it('lists only the latest active days, and no entries today as zero', () => {
    const rows = Array.from({ length: RECENT_DAYS + 3 }, (_, i) =>
      row(`2026-09-${String(i + 10)}`, 9, [1]),
    );
    const s = computeInsights(rows, today, false);
    expect(s.recentDays).toHaveLength(RECENT_DAYS);
    expect(s.recentDays[0]!.date).toBe('2026-09-19');
    expect(s.today).toEqual({ entries: 0, sum: 0 });
  });

  it('counts attempts that reached the target on their own', () => {
    const s = computeInsights([row('2026-10-02', 9, [30, 12, 31], 30)], today, true);
    expect(s.reachedTarget).toBe(2);
    expect(computeInsights([row('2026-10-02', 9, [30])], today, false).reachedTarget).toBeNull();
  });

  it('counts the days that beat the best so far', () => {
    const s = computeInsights(
      [
        row('2026-10-01', 9, [8]),
        row('2026-10-02', 9, [12]),
        row('2026-10-02', 20, [14]), // same day, later hour: still one day
        row('2026-10-03', 9, [10]), // below the record
        row('2026-10-04', 9, [14]), // equal is not a new best
        row('2026-10-05', 9, [21]),
      ],
      today,
      false,
    );
    expect(s.bests).toEqual({
      first: 8,
      firstDate: '2026-10-01',
      beaten: 2,
      latestDate: '2026-10-05',
    });
    expect(s.activeDays).toBe(5);
  });

  it('leaves the first day as the best until a later day beats it', () => {
    const s = computeInsights(
      [row('2026-10-01', 9, [20]), row('2026-10-02', 9, [5])],
      today,
      false,
    );
    expect(s.bests).toMatchObject({ first: 20, beaten: 0, latestDate: null });
  });

  it('averages per entry and per active day; the busiest day is the first to reach the most', () => {
    const s = computeInsights(
      [row('2026-10-01', 9, [10, 20]), row('2026-10-02', 9, [30]), row('2026-10-03', 9, [5, 5])],
      today,
      false,
    );
    expect(s.average).toBe(14);
    expect(s.perActiveDay).toBeCloseTo(70 / 3);
    expect(s.entriesPerActiveDay).toBeCloseTo(5 / 3);
    expect(s.busiestDay).toEqual({ total: 30, date: '2026-10-01' });
    expect(s.largest).toEqual({ value: 30, date: '2026-10-02' });
  });

  it('is empty without entries', () => {
    const s = computeInsights([], today, true);
    expect(s).toMatchObject({
      entries: 0,
      average: 0,
      largest: null,
      busiestDay: null,
      bests: null,
      reachedTarget: 0,
      rhythm: null,
    });
  });
});

describe('rhythm', () => {
  it('waits for enough active days', () => {
    const rows = Array.from({ length: RHYTHM_MIN_DAYS - 1 }, (_, i) =>
      row(`2026-10-0${i + 1}`, 19, [1]),
    );
    expect(computeInsights(rows, today, false).rhythm).toBeNull();
  });

  it('finds the weekday and part of the day with the most active days', () => {
    // Mondays in October 2026: 5, 12, 19. Evenings three times, one morning.
    const rows = [
      row('2026-10-05', 19, [1]),
      row('2026-10-05', 20, [1, 1, 1]), // several entries, one evening, one day
      row('2026-10-07', 8, [1]),
      row('2026-10-12', 18, [1]),
      row('2026-10-14', 23, [1]),
      row('2026-10-19', 17, [1]),
    ];
    const { rhythm } = computeInsights(rows, today, false);
    expect(rhythm?.weekday).toEqual({ key: 1, days: 3 });
    expect(rhythm?.dayPart).toEqual({ key: 'evening', days: 3 });
  });

  it('names nothing when the top is a tie', () => {
    const rows = ['01', '02', '03', '04', '05', '06'].map((d, i) =>
      row(`2026-10-${d}`, i % 2 === 0 ? 7 : 13, [1]),
    );
    const { rhythm } = computeInsights(rows, today, false);
    expect(rhythm?.weekday).toBeNull(); // six different weekdays
    expect(rhythm?.dayPart).toBeNull(); // three early mornings, three afternoons
  });

  it('splits the day into parts, with night wrapping past midnight', () => {
    expect([4, 5, 7, 8, 11, 12, 16, 17, 20, 21, 0].map(dayPartOf)).toEqual([
      'night',
      'early',
      'early',
      'morning',
      'morning',
      'afternoon',
      'afternoon',
      'evening',
      'evening',
      'night',
      'night',
    ]);
  });
});
