export type CounterReminder = {
  counterId: string;
  enabled: boolean;
  /** Minutes after local midnight, 0…1439. Default 1200 (8:00 PM). */
  timeMinutes: number;
  createdAt: number;
  updatedAt: number;
};

export const DEFAULT_REMINDER_MINUTES = 20 * 60;
export const REMINDER_HORIZON_DAYS = 7;
export const MAX_REMINDERS_PER_DAY = 5;
export const REMINDER_ID_PREFIX = 'counter-reminder:';

export function isValidReminderMinutes(m: number): boolean {
  return Number.isInteger(m) && m >= 0 && m <= 1439;
}

export function formatReminderTime(minutes: number): string {
  const h24 = Math.floor(minutes / 60);
  const mm = String(minutes % 60).padStart(2, '0');
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${mm} ${suffix}`;
}
