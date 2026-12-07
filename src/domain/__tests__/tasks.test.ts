import {
  completedTheDay,
  isTaskDone,
  remaining,
  summarizeDay,
  taskFraction,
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
