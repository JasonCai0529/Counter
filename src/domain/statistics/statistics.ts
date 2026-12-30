import { combineMeasure, type Counter, type CounterGoal } from '../counter/types';
import { type CalendarDate, addDays, daysBetween, parseYMD } from '../period/calendarDate';
import { monthLong, monthShort, shortDate, weekdayShort, windowRange } from '../period/format';
import { isRepeating, periodContaining, type PeriodWindow } from '../period/periods';
import type { InsightsReadModel } from './insights';
import { type DailyAggregate, type PeriodSummary, summarizePeriods } from './periodSummaries';

export type ChartBar = {
  key: string;
  /** Small line above the label: a daily bar's weekday letter, else ''. */
  tick: string;
  /** Under the bar: day of month, a week's first day, or a month. */
  label: string;
  /** The month (or, for months, the year) the bar belongs to; drawn where it changes. */
  group: string;
  /** Spoken/readout form, e.g. "Oct 11" or "Sep 23 – 29". */
  a11yLabel: string;
  /** Above the chart while the bar is pressed, e.g. "Today, Thu Dec 11". */
  readout: string;
  total: number;
  isCurrent: boolean;
};

/** The period-based figures, from daily totals. */
export type PeriodStatistics = {
  currentWindow: PeriodWindow;
  currentTotal: number;
  /** All-time total, or the best attempt ever for one-go Counters. */
  lifetimeTotal: number;
  entryCount: number;
  activeDays: number;
  /** Distinct active days in the 30 days ending today. */
  activeDaysLast30: number;
  trackingSince: CalendarDate;
  /** Calendar days since creation, counting today. */
  trackingDays: number;
  firstEntryDate: CalendarDate | null;
  lastEntryDate: CalendarDate | null;
  /** Repeating Counters only. */
  completedPeriods: number;
  averagePerCompletedPeriod: number | null;
  bestPeriod: { key: string; window: PeriodWindow; total: number } | null;
  /** Target performance; null when it is not meaningful. */
  targetHits: number | null;
  targetHitRate: number | null;
  targetEvaluatedPeriods: number | null;
  chart: { bars: ChartBar[]; target: number | null; caption: string };
};

/** Everything the Statistics screen shows: period figures plus what single entries say. */
export type StatisticsReadModel = PeriodStatistics & { insights: InsightsReadModel };

const CHART_SPAN: Record<Counter['period'], number> = {
  daily: 14,
  weekly: 12,
  monthly: 12,
  lifetime: 12,
};

type Config = Pick<Counter, 'period' | 'anchorDate' | 'target'> & {
  goal?: Counter['goal'];
};

/**
 * Where the month (or year) row names a new group: the first bar, then each
 * change. The first bar's name is dropped when a change follows too soon
 * for both names to fit.
 */
export function groupStarts(bars: readonly Pick<ChartBar, 'group'>[]): number[] {
  const starts: number[] = [];
  bars.forEach((b, i) => {
    if (i === 0 || b.group !== bars[i - 1]!.group) starts.push(i);
  });
  if (starts.length > 1 && starts[1]! <= 2) starts.shift();
  return starts;
}

/** Labels for one period's bar: weekday over day for days, month row beneath. */
function barLabels(
  window: PeriodWindow,
  isCurrent: boolean,
): Pick<ChartBar, 'tick' | 'label' | 'group' | 'readout'> {
  const { y, m, d } = parseYMD(window.start);
  if (window.period === 'monthly') {
    const name = `${monthLong(m)} ${y}`;
    return {
      tick: '',
      label: monthShort(m),
      group: String(y),
      readout: isCurrent ? `This month, ${name}` : name,
    };
  }
  if (window.period === 'weekly') {
    const range = windowRange(window);
    return {
      tick: '',
      label: String(d),
      group: monthShort(m),
      readout: isCurrent ? `This week, ${range}` : `Week of ${range}`,
    };
  }
  const day = `${weekdayShort(window.start)} ${shortDate(window.start)}`;
  return {
    tick: weekdayShort(window.start).charAt(0),
    label: String(d),
    group: monthShort(m),
    readout: isCurrent ? `Today, ${day}` : day,
  };
}

/**
 * Pure statistic semantics (docs/02, 06): incomplete current periods never
 * count as target misses; averages use completed periods only; Lifetime
 * Counters get calendar-month contribution bars instead of fake periods.
 */
export function computeStatistics(
  counter: Config,
  aggregates: readonly DailyAggregate[],
  today: CalendarDate,
): PeriodStatistics {
  const goal = counter.goal ?? 'total';
  let lifetimeTotal = 0;
  let entryCount = 0;
  let activeDays = 0;
  let activeDaysLast30 = 0;
  const since30 = addDays(today, -29);
  for (const a of aggregates) {
    lifetimeTotal = combineMeasure(goal, lifetimeTotal, a.total);
    entryCount += a.count;
    if (a.count > 0) {
      activeDays += 1;
      if (a.date >= since30 && a.date <= today) activeDaysLast30 += 1;
    }
  }
  const firstEntryDate = aggregates[0]?.date ?? null;
  const lastEntryDate = aggregates[aggregates.length - 1]?.date ?? null;
  const currentWindow = periodContaining(counter.period, counter.anchorDate, today);
  const trackingDays = Math.max(1, daysBetween(counter.anchorDate, today) + 1);

  const base = {
    currentWindow,
    lifetimeTotal,
    entryCount,
    activeDays,
    activeDaysLast30,
    trackingSince: counter.anchorDate,
    trackingDays,
    firstEntryDate,
    lastEntryDate,
  };

  if (!isRepeating(counter.period)) {
    return {
      ...base,
      currentTotal: lifetimeTotal,
      completedPeriods: 0,
      averagePerCompletedPeriod: null,
      bestPeriod: null,
      targetHits: null,
      targetHitRate: null,
      targetEvaluatedPeriods: null,
      chart: lifetimeMonthlyChart(aggregates, today, goal),
    };
  }

  const periods = summarizePeriods(counter, aggregates, today);
  const current = periods[0];
  const completed = periods.slice(1);
  const completedSum = completed.reduce((s, p) => s + p.total, 0);

  let best: PeriodSummary | null = null;
  for (const p of periods) if (p.total > 0 && (best == null || p.total > best.total)) best = p;

  let targetHits: number | null = null;
  let targetHitRate: number | null = null;
  let targetEvaluatedPeriods: number | null = null;
  if (counter.target != null) {
    const completedHits = completed.filter((p) => p.hit).length;
    const currentHit = current?.hit ? 1 : 0;
    targetHits = completedHits + currentHit;
    // The current period only counts once it has been hit: an unfinished
    // period is not a miss.
    targetEvaluatedPeriods = completed.length + currentHit;
    targetHitRate = targetEvaluatedPeriods > 0 ? targetHits / targetEvaluatedPeriods : null;
  }

  const span = CHART_SPAN[counter.period];
  const spanLabel =
    counter.period === 'daily'
      ? 'Last 14 days'
      : counter.period === 'weekly'
        ? 'Last 12 weeks'
        : 'Last 12 months';
  const bars: ChartBar[] = periods
    .slice(0, span)
    .reverse()
    .map((p) => ({
      key: p.key,
      ...barLabels(p.window, p.isCurrent),
      a11yLabel:
        p.window.period === 'monthly'
          ? `${monthLong(parseYMD(p.window.start).m)} ${parseYMD(p.window.start).y}`
          : windowRange(p.window),
      total: p.total,
      isCurrent: p.isCurrent,
    }));

  return {
    ...base,
    currentTotal: current?.total ?? 0,
    completedPeriods: completed.length,
    averagePerCompletedPeriod: completed.length > 0 ? completedSum / completed.length : null,
    bestPeriod: best ? { key: best.key, window: best.window, total: best.total } : null,
    targetHits,
    targetHitRate,
    targetEvaluatedPeriods,
    chart: {
      bars,
      target: counter.target,
      caption: goal === 'single' ? `Best attempt, ${spanLabel.toLowerCase()}` : spanLabel,
    },
  };
}

function lifetimeMonthlyChart(
  aggregates: readonly DailyAggregate[],
  today: CalendarDate,
  goal: CounterGoal,
): PeriodStatistics['chart'] {
  const { y, m } = parseYMD(today);
  const buckets: ChartBar[] = [];
  const index = new Map<string, ChartBar>();
  for (let i = 11; i >= 0; i--) {
    const zero = m - 1 - i;
    const year = y + Math.floor(zero / 12);
    const month = (((zero % 12) + 12) % 12) + 1;
    const key = `${year}-${String(month).padStart(2, '0')}`;
    const bar: ChartBar = {
      key,
      tick: '',
      label: monthShort(month),
      group: String(year),
      a11yLabel: `${monthLong(month)} ${year}`,
      readout: `${i === 0 ? 'This month, ' : ''}${monthLong(month)} ${year}`,
      total: 0,
      isCurrent: i === 0,
    };
    buckets.push(bar);
    index.set(key, bar);
  }
  for (const a of aggregates) {
    const bar = index.get(a.date.slice(0, 7));
    if (bar) bar.total = combineMeasure(goal, bar.total, a.total);
  }
  return {
    bars: buckets,
    target: null,
    caption:
      goal === 'single'
        ? 'Best attempt per month, last 12 months'
        : 'Added per month, last 12 months',
  };
}
