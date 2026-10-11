import { planReminders, type ReminderCandidate } from '../reminder/planner';
import { formatReminderTime } from '../reminder/types';

const at = (h: number, m = 0) => new Date(2026, 9, 11, h, m).getTime();

function candidate(over: Partial<ReminderCandidate> & { counterId: string }): ReminderCandidate {
  return {
    title: over.counterId,
    active: true,
    enabled: true,
    timeMinutes: 20 * 60,
    lastProgressDate: null,
    ...over,
  };
}

describe('reminder planner', () => {
  it('schedules nothing for disabled or inactive counters', () => {
    expect(
      planReminders(
        [
          candidate({ counterId: 'a', enabled: false }),
          candidate({ counterId: 'b', active: false }),
        ],
        at(9),
      ),
    ).toEqual([]);
  });

  it('plans a rolling 7-day horizon at the chosen local time', () => {
    const plan = planReminders([candidate({ counterId: 'a' })], at(9));
    expect(plan).toHaveLength(7);
    expect(plan[0]!.date).toBe('2026-10-11');
    expect(plan[0]!.fireAt).toMatchObject({ hour: 20, minute: 0 });
    expect(plan[6]!.date).toBe('2026-10-17');
  });

  it('skips today when progress already exists today', () => {
    const plan = planReminders(
      [candidate({ counterId: 'a', lastProgressDate: '2026-10-11' })],
      at(9),
    );
    expect(plan[0]!.date).toBe('2026-10-12');
    expect(plan).toHaveLength(6);
  });

  it('skips a time already passed today', () => {
    const plan = planReminders([candidate({ counterId: 'a' })], at(21));
    expect(plan[0]!.date).toBe('2026-10-12');
  });

  it('aggregates same-time reminders into one notification', () => {
    const plan = planReminders(
      [candidate({ counterId: 'Gym' }), candidate({ counterId: 'Study' })],
      at(9),
    );
    expect(plan).toHaveLength(7);
    expect(plan[0]!.counterIds).toEqual(['Gym', 'Study']);
    expect(plan[0]!.body).toContain('Gym and Study');
  });

  it('never exceeds five notifications per day and never drops a counter', () => {
    const cs = Array.from({ length: 9 }, (_, i) =>
      candidate({ counterId: `c${i}`, timeMinutes: 12 * 60 + i * 30 }),
    );
    const plan = planReminders(cs, at(9));
    const perDay = new Map<string, string[]>();
    for (const p of plan) perDay.set(p.date, [...(perDay.get(p.date) ?? []), ...p.counterIds]);
    for (const date of perDay.keys()) {
      expect(plan.filter((p) => p.date === date).length).toBeLessThanOrEqual(5);
      expect(perDay.get(date)!.sort()).toEqual(cs.map((c) => c.counterId).sort());
    }
  });

  it('uses neutral, non-punitive copy', () => {
    const plan = planReminders([candidate({ counterId: 'a', title: 'Gym' })], at(9));
    const text = `${plan[0]!.title} ${plan[0]!.body}`.toLowerCase();
    for (const word of ['streak', 'miss', 'lose', 'fail', 'broke'])
      expect(text).not.toContain(word);
  });

  it('formats times', () => {
    expect(formatReminderTime(1200)).toBe('8:00 PM');
    expect(formatReminderTime(0)).toBe('12:00 AM');
    expect(formatReminderTime(725)).toBe('12:05 PM');
  });
});
