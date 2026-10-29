import { InteractionLedger } from '../../features/counter/interaction/interactionLedger';
import { combineMeasure } from '../counter/types';
import { validateDraft } from '../counter/validation';
import { isTargetCrossing, progressFraction } from '../progress/rules';
import { summarizePeriods } from '../statistics/periodSummaries';
import { computeStatistics } from '../statistics/statistics';

describe('in one go', () => {
  it('a period measure is the best attempt, not the sum', () => {
    const best = [1, 1, 8].reduce((acc, v) => combineMeasure('single', acc, v), 0);
    expect(best).toBe(8);
    expect(isTargetCrossing(0, best, 10)).toBe(false);
    expect([1, 1, 8].reduce((acc, v) => combineMeasure('total', acc, v), 0)).toBe(10);
  });

  it('progress is all or nothing', () => {
    expect(progressFraction(9, 10, 'single')).toBe(0);
    expect(progressFraction(10, 10, 'single')).toBe(1);
    expect(progressFraction(14, 10, 'single')).toBe(1);
    expect(progressFraction(5, 10, 'total')).toBe(0.5);
    expect(progressFraction(5, null, 'single')).toBeNull();
  });

  it('validation requires Amount mode and a target', () => {
    const base = { title: 'Push-ups', unit: 'reps', period: 'daily' as const };
    expect(validateDraft({ ...base, mode: 'tap', goal: 'single', target: 10 }).ok).toBe(false);
    expect(validateDraft({ ...base, mode: 'amount', goal: 'single', target: null }).ok).toBe(false);
    expect(validateDraft({ ...base, mode: 'amount', goal: 'single', target: 10 })).toMatchObject({
      ok: true,
      value: { goal: 'single' },
    });
    // Old drafts without a goal keep the cumulative meaning.
    expect(validateDraft({ ...base, mode: 'tap', target: 10 })).toMatchObject({
      ok: true,
      value: { goal: 'total' },
    });
  });

  it('the ledger mirror never adds attempts together', () => {
    const l = new InteractionLedger('single');
    l.load(0);
    expect(l.begin(6)).toEqual({ before: 0, after: 6 });
    expect(l.begin(3)).toEqual({ before: 6, after: 6 });
    expect(l.begin(11)).toEqual({ before: 6, after: 11 });
    // Undo of an attempt can't be subtracted: hold until the DB resync.
    expect(l.begin(-11)).toEqual({ before: 11, after: 11 });
    const sum = new InteractionLedger();
    sum.load(0);
    sum.begin(6);
    expect(sum.begin(3).after).toBe(9);
  });

  it('summaries and statistics fold days by best attempt', () => {
    const counter = {
      period: 'daily' as const,
      anchorDate: '2026-10-01',
      target: 10,
      goal: 'single' as const,
    };
    const aggregates = [
      { date: '2026-10-01', total: 9, count: 2 },
      { date: '2026-10-02', total: 12, count: 3 },
    ];
    const periods = summarizePeriods(counter, aggregates, '2026-10-03');
    expect(periods.map((p) => [p.total, p.hit])).toEqual([
      [0, false],
      [12, true],
      [9, false],
    ]);
    const stats = computeStatistics(counter, aggregates, '2026-10-03');
    expect(stats.lifetimeTotal).toBe(12);
    expect(stats.chart.caption).toBe('Best attempt, last 14 days');
    const lifetime = computeStatistics(
      { ...counter, period: 'lifetime' as const },
      aggregates,
      '2026-10-03',
    );
    expect(lifetime.chart.bars[lifetime.chart.bars.length - 1]!.total).toBe(12);
  });
});
