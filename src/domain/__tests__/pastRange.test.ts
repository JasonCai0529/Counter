import { clampDay, pastLoggableRange } from '../progress/past';

const c = (period: 'daily' | 'weekly' | 'monthly' | 'lifetime', status = 'active' as const) => ({
  period,
  anchorDate: '2026-10-01',
  status,
});

describe('days open to earlier-day logging', () => {
  it('runs from creation to the day before the current period', () => {
    expect(pastLoggableRange(c('daily'), '2026-10-11')).toEqual({
      first: '2026-10-01',
      last: '2026-10-10',
    });
    // Weekly from Thu 1 Oct: the current week starts on 8 Oct.
    expect(pastLoggableRange(c('weekly'), '2026-10-11')).toEqual({
      first: '2026-10-01',
      last: '2026-10-07',
    });
    expect(pastLoggableRange(c('monthly'), '2026-11-20')).toEqual({
      first: '2026-10-01',
      last: '2026-10-31',
    });
  });

  it('is empty in the first period, for lifetime and for inactive Counters', () => {
    expect(pastLoggableRange(c('daily'), '2026-10-01')).toBeNull();
    expect(pastLoggableRange(c('weekly'), '2026-10-05')).toBeNull();
    expect(pastLoggableRange(c('lifetime'), '2027-01-01')).toBeNull();
    expect(
      pastLoggableRange({ ...c('daily'), status: 'archived' as never }, '2026-10-11'),
    ).toBeNull();
  });

  it('clamps a day into the range', () => {
    const r = { first: '2026-10-01', last: '2026-10-10' };
    expect(clampDay('2026-09-20', r)).toBe('2026-10-01');
    expect(clampDay('2026-10-05', r)).toBe('2026-10-05');
    expect(clampDay('2026-10-11', r)).toBe('2026-10-10');
  });
});
