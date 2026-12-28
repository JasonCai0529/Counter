import {
  completedTheDay,
  isOnDay,
  isTaskDone,
  remaining,
  spanDays,
  spanPosition,
  summarizeDay,
  taskFraction,
  validateSchedule,
  validateTaskDraft,
} from '../tasks/rules';

describe('task rules', () => {
  it('a check task asks for no number and is done at 1 (D-041)', () => {
    expect(
      validateTaskDraft({
        title: 'Call home',
        target: null,
        unit: 'x',
        counterId: null,
        checkoff: true,
      }),
    ).toEqual({
      ok: true,
      value: { title: 'Call home', target: 1, unit: '', counterId: null, checkoff: true },
    });
  });

  it('a task needs a name and a positive number', () => {
    const base = { unit: '', counterId: null };
    expect(validateTaskDraft({ ...base, title: ' ', target: 5 }).ok).toBe(false);
    expect(validateTaskDraft({ ...base, title: 'Read', target: null }).ok).toBe(false);
    expect(validateTaskDraft({ ...base, title: 'Read', target: 0 }).ok).toBe(false);
    expect(
      validateTaskDraft({ ...base, title: '  Pot   balls ', target: 50, unit: ' balls ' }),
    ).toEqual({
      ok: true,
      value: { title: 'Pot balls', target: 50, unit: 'balls', counterId: null, checkoff: false },
    });
  });

  it('progress is capped for display but overshoot still counts as done', () => {
    expect(taskFraction(25, 20)).toBe(1);
    expect(taskFraction(5, 20)).toBe(0.25);
    expect(isTaskDone(20, 20)).toBe(true);
    expect(isTaskDone(19.9, 20)).toBe(false);
    expect(remaining(25, 20)).toBe(0);
    expect(remaining(12, 50)).toBe(38);
  });

  it('a day is the mean of its tasks, and completes exactly once', () => {
    const before = summarizeDay([
      { done: true, fraction: 1 },
      { done: false, fraction: 0.5 },
    ]);
    expect(before).toEqual({ total: 2, done: 1, fraction: 0.75, allDone: false });
    const after = summarizeDay([
      { done: true, fraction: 1 },
      { done: true, fraction: 1 },
    ]);
    expect(completedTheDay(before, after)).toBe(true);
    expect(completedTheDay(after, after)).toBe(false);
    expect(summarizeDay([])).toEqual({ total: 0, done: 0, fraction: 0, allDone: false });
  });
});

describe('scheduling (D-051)', () => {
  const today = '2026-12-27';
  it('accepts today, tomorrow and runs within a year', () => {
    expect(validateSchedule({ start: today, end: null }, today)).toMatchObject({ ok: true });
    expect(validateSchedule({ start: '2026-12-28', end: '2027-01-03' }, today)).toEqual({
      ok: true,
      value: { start: '2026-12-28', end: '2027-01-03' },
    });
  });

  it('refuses earlier starts, finishes on or before the start, and over-long runs', () => {
    expect(validateSchedule({ start: '2026-12-26', end: null }, today).ok).toBe(false);
    expect(validateSchedule({ start: today, end: today }, today).ok).toBe(false);
    expect(validateSchedule({ start: today, end: '2027-12-28' }, today).ok).toBe(false);
    expect(validateSchedule({ start: '2027-12-28', end: null }, today).ok).toBe(false);
  });

  it('a run under way keeps its start, and can’t finish before today', () => {
    expect(validateSchedule({ start: '2026-12-20', end: '2026-12-30' }, today, true).ok).toBe(true);
    expect(validateSchedule({ start: '2026-12-20', end: '2026-12-26' }, today, true).ok).toBe(
      false,
    );
    expect(validateSchedule({ start: '2026-12-20', end: null }, today, true).ok).toBe(false);
  });

  it('places a day within a run', () => {
    const run = { localDate: '2026-12-27', endDate: '2027-01-02' };
    expect(spanPosition(run, '2026-12-29')).toEqual({ day: 3, days: 7, endDate: '2027-01-02' });
    expect(spanPosition({ localDate: today, endDate: null }, today)).toBeNull();
    expect(isOnDay(run, '2027-01-02')).toBe(true);
    expect(isOnDay(run, '2027-01-03')).toBe(false);
    expect(spanDays('2026-12-27', '2027-01-02')).toBe(7);
  });
});
