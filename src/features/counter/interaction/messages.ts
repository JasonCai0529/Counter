/**
 * Target-reached messages: evidence, not shouting (docs/03 copy style). The
 * prototype's "That's a wrap on today" assumed a daily period, so messages are
 * chosen per period.
 */
const COMMON = ['Target reached.', 'Every one of those counted.', 'You showed up. Again.', 'Look at that number.', 'That’s the target. Done.'];
const BY_PERIOD: Record<string, string[]> = {
  daily: ['That’s today’s target.'],
  weekly: ['That’s this week’s target.'],
  monthly: ['That’s this month’s target.'],
  lifetime: ['All of that, added up.'],
};

export function ceremonyMessage(period: string, rand: () => number = Math.random): string {
  const pool = [...COMMON, ...(BY_PERIOD[period] ?? [])];
  return pool[Math.floor(rand() * pool.length)]!;
}
