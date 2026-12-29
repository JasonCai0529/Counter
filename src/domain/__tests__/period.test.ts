import {
  addDays,
  addMonthsClamped,
  daysBetween,
  isCalendarDate,
  localDateOf,
} from '../period/calendarDate';
import { calendarLeaf, ceremonyLeaf, periodLeaf, timeLeft, windowRange } from '../period/format';
import {
  periodBounds,
  periodContaining,
  periodIndexFor,
  recentWindows,
  windowFromKey,
} from '../period/periods';

describe('calendar dates', () => {
  it('validates real dates only', () => {
    expect(isCalendarDate('2024-02-29')).toBe(true);
    expect(isCalendarDate('2023-02-29')).toBe(false);
    expect(isCalendarDate('2024-13-01')).toBe(false);
    expect(isCalendarDate('2024-1-01')).toBe(false);
  });

  it('adds days across month/year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29');
    expect(daysBetween('2026-01-01', '2027-01-01')).toBe(365);
  });

  it('is unaffected by DST transitions (US spring forward / fall back)', () => {
    expect(addDays('2026-03-08', 1)).toBe('2026-03-09');
    expect(addDays('2026-11-01', 1)).toBe('2026-11-02');
    expect(daysBetween('2026-03-07', '2026-03-09')).toBe(2);
    expect(daysBetween('2026-10-31', '2026-11-02')).toBe(2);
  });

  it('clamps monthly anchors in short months', () => {
    expect(addMonthsClamped('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonthsClamped('2024-01-31', 1)).toBe('2024-02-29');
    expect(addMonthsClamped('2026-01-31', 2)).toBe('2026-03-31');
    expect(addMonthsClamped('2026-01-30', 1)).toBe('2026-02-28');
    expect(addMonthsClamped('2026-01-29', 1)).toBe('2026-02-28');
    expect(addMonthsClamped('2026-01-28', 1)).toBe('2026-02-28');
    expect(addMonthsClamped('2026-12-15', 1)).toBe('2027-01-15');
    expect(addMonthsClamped('2026-03-31', -1)).toBe('2026-02-28');
  });

  it('derives the local date of an instant in the device zone', () => {
    const ms = new Date(2026, 9, 11, 23, 59, 59).getTime();
    expect(localDateOf(ms)).toBe('2026-10-11');
    expect(localDateOf(ms + 1000)).toBe('2026-10-12');
  });
});

describe('daily periods', () => {
  it('is the local calendar day', () => {
    const w = periodContaining('daily', '2026-10-01', '2026-10-11');
    expect(w).toEqual({ period: 'daily', index: 10, start: '2026-10-11', end: '2026-10-12' });
  });
  it('rolls over at midnight across DST without skipping or repeating', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 400; i++) {
      const w = periodBounds('daily', '2026-01-01', i);
      expect(seen.has(w.start)).toBe(false);
      seen.add(w.start);
      expect(daysBetween(w.start, w.end!)).toBe(1);
    }
  });
});

describe('weekly periods', () => {
  it('are seven-day blocks anchored on the creation date', () => {
    expect(periodContaining('weekly', '2026-09-23', '2026-09-29').start).toBe('2026-09-23');
    expect(periodContaining('weekly', '2026-09-23', '2026-09-30').start).toBe('2026-09-30');
    expect(periodContaining('weekly', '2026-09-23', '2026-09-30').index).toBe(1);
  });
  it('cross year boundaries', () => {
    const w = periodContaining('weekly', '2026-12-28', '2027-01-03');
    expect(w.start).toBe('2026-12-28');
    expect(w.end).toBe('2027-01-04');
  });
});

describe('monthly periods', () => {
  it.each([
    ['2026-01-01', '2026-02-01', '2026-02-01', 1],
    ['2026-01-28', '2026-02-27', '2026-01-28', 0],
    ['2026-01-29', '2026-02-28', '2026-02-28', 1],
    ['2026-01-30', '2026-03-29', '2026-02-28', 1],
    ['2026-01-30', '2026-03-30', '2026-03-30', 2],
    ['2026-01-31', '2026-02-28', '2026-02-28', 1],
    ['2026-01-31', '2026-03-30', '2026-02-28', 1],
    ['2026-01-31', '2026-03-31', '2026-03-31', 2],
    ['2024-01-31', '2024-02-29', '2024-02-29', 1],
    ['2023-12-31', '2024-01-15', '2023-12-31', 0],
  ])('anchor %s, date %s → period starting %s (#%i)', (anchor, date, start, index) => {
    const w = periodContaining('monthly', anchor, date);
    expect(w.start).toBe(start);
    expect(w.index).toBe(index);
    expect(date >= w.start && date < w.end!).toBe(true);
  });

  it('tiles time without gaps or overlap for every anchor day 1–31', () => {
    for (let day = 1; day <= 31; day++) {
      const anchor = `2026-01-${String(day).padStart(2, '0')}`;
      for (let i = 0; i < 30; i++) {
        const a = periodBounds('monthly', anchor, i);
        const b = periodBounds('monthly', anchor, i + 1);
        expect(a.end).toBe(b.start);
        expect(periodIndexFor('monthly', anchor, a.start)).toBe(i);
        expect(periodIndexFor('monthly', anchor, addDays(a.end!, -1))).toBe(i);
      }
    }
  });
});

describe('lifetime', () => {
  it('never resets', () => {
    const w = periodContaining('lifetime', '2020-01-01', '2030-06-01');
    expect(w).toEqual({ period: 'lifetime', index: 0, start: '2020-01-01', end: null });
    expect(recentWindows('lifetime', '2020-01-01', '2030-06-01', 7)).toHaveLength(1);
  });
});

describe('window helpers', () => {
  it('lists recent windows oldest first, never before #0', () => {
    const ws = recentWindows('daily', '2026-10-09', '2026-10-11', 7);
    expect(ws.map((w) => w.start)).toEqual(['2026-10-09', '2026-10-10', '2026-10-11']);
  });
  it('resolves route keys only at period starts', () => {
    expect(windowFromKey('weekly', '2026-09-23', '2026-09-30')?.index).toBe(1);
    expect(windowFromKey('weekly', '2026-09-23', '2026-10-01')).toBeNull();
    expect(windowFromKey('weekly', '2026-09-23', 'nope')).toBeNull();
  });
  it('formats ranges', () => {
    expect(windowRange(periodBounds('daily', '2026-09-23', 0))).toBe('Sep 23');
    expect(windowRange(periodBounds('weekly', '2026-09-23', 0))).toBe('Sep 23 – 29');
    expect(windowRange(periodBounds('weekly', '2026-09-28', 0))).toBe('Sep 28 – Oct 4');
    expect(windowRange(periodBounds('weekly', '2026-12-29', 0))).toBe('Dec 29, 2026 – Jan 4, 2027');
    expect(windowRange(periodBounds('lifetime', '2026-09-23', 0))).toBe('Since Sep 23, 2026');
  });
  it('describes time left', () => {
    const w = periodBounds('daily', '2026-10-11', 0);
    const now = new Date(2026, 9, 11, 19, 0).getTime();
    expect(timeLeft(w, now)).toBe('5 hours left');
    expect(timeLeft(w, new Date(2026, 9, 11, 23, 30).getTime())).toBe('30 min left');
    expect(timeLeft(periodBounds('lifetime', '2026-10-11', 0), now)).toBeNull();
  });
});

describe('calendar leaf', () => {
  it('names yesterday, then the weekday in full', () => {
    expect(calendarLeaf('2026-12-25', '2026-12-26')).toEqual({
      month: 'DEC',
      day: '25',
      title: 'Yesterday',
      spoken: 'Yesterday, Friday, December 25',
    });
    expect(calendarLeaf('2026-12-14', '2026-12-26')).toEqual({
      month: 'DEC',
      day: '14',
      title: 'Monday',
      spoken: 'Monday, December 14',
    });
  });

  it('adds the year on the band for an earlier year', () => {
    const leaf = calendarLeaf('2025-12-31', '2026-01-02');
    expect(leaf.month).toBe('DEC \u201925');
    expect(leaf.title).toBe('Wednesday');
    expect(leaf.spoken).toBe('Wednesday, December 31, 2025');
  });
});

describe('period leaf', () => {
  it('draws a day as its own page, today included', () => {
    const w = periodContaining('daily', '2026-10-01', '2026-12-27');
    expect(periodLeaf(w, '2026-12-27')).toMatchObject({ band: 'DEC', body: '27', title: 'Today' });
  });

  it('draws a week as the page it started on, titled with its range', () => {
    const w = periodContaining('weekly', '2026-12-01', '2026-12-27');
    const leaf = periodLeaf(w, '2026-12-27');
    expect(leaf?.band).toBe('DEC');
    expect(leaf?.title).toBe('This week');
    const past = periodContaining('weekly', '2026-12-01', '2026-12-10');
    expect(periodLeaf(past, '2026-12-27')).toMatchObject({ body: '8', title: 'Dec 8 – 14' });
  });

  it('gives lifetime no page', () => {
    expect(periodLeaf(periodBounds('lifetime', '2026-10-11', 0), '2026-12-27')).toBeNull();
  });
});

describe('ceremony page (D-052)', () => {
  it('a day is its date', () => {
    const w = { period: 'daily' as const, index: 0, start: '2026-12-28', end: '2026-12-29' };
    expect(ceremonyLeaf(w, '20')).toEqual({
      band: 'DEC',
      big: '28',
      sub: 'Monday',
      done: 'Mon, Dec 28',
    });
  });

  it('a week is its days, naming both months when it crosses one', () => {
    const w = { period: 'weekly' as const, index: 0, start: '2026-12-22', end: '2026-12-29' };
    expect(ceremonyLeaf(w, '5')).toEqual({
      band: 'DEC',
      big: '22–28',
      sub: 'This week',
      done: 'Dec 22 – 28',
    });
    const across = { period: 'weekly' as const, index: 1, start: '2026-12-29', end: '2027-01-05' };
    expect(ceremonyLeaf(across, '5')).toMatchObject({ band: 'DEC – JAN', big: '29–4' });
  });

  it('a month is its month, or its first day when it starts mid-month', () => {
    const whole = { period: 'monthly' as const, index: 0, start: '2026-12-01', end: '2027-01-01' };
    expect(ceremonyLeaf(whole, '30')).toMatchObject({
      band: '2026',
      big: 'Dec',
      sub: 'This month',
    });
    const anchored = {
      period: 'monthly' as const,
      index: 0,
      start: '2026-12-05',
      end: '2027-01-05',
    };
    expect(ceremonyLeaf(anchored, '30')).toMatchObject({
      big: 'Dec 5',
      sub: 'to Jan 4',
      done: 'Dec 5 – Jan 4',
    });
  });

  it('lifetime has no dates: the page is the goal', () => {
    const w = { period: 'lifetime' as const, index: 0, start: '2026-01-01', end: null };
    expect(ceremonyLeaf(w, '1,000')).toEqual({
      band: 'GOAL',
      big: '1,000',
      sub: 'All time',
      done: 'Goal reached',
    });
  });
});
