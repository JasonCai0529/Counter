import type { CalendarDate } from '../period/calendarDate';

export type ProgressEntry = {
  id: string;
  counterId: string;
  value: number;
  note: string | null;
  /** When the progress is considered to have happened (may be retrospective). */
  loggedAt: number;
  /** Calendar day the progress belongs to; decides period membership. */
  localDate: CalendarDate;
  timezoneOffsetMinutes: number;
  /** When the row was written. */
  createdAt: number;
};

/** What a recording transaction reports back. */
export type RecordOutcome = {
  entryId: string;
  counterId: string;
  value: number;
  /** Totals of the period the entry landed in, before/after this entry. */
  before: number;
  after: number;
  /** True only for a genuine crossing in the *current* period. */
  ceremony: boolean;
  /** Whether the entry landed in the current period (retrospective entries may not). */
  inCurrentPeriod: boolean;
  localDate: CalendarDate;
};

export type DeleteOutcome = {
  entryId: string;
  counterId: string;
  value: number;
  localDate: CalendarDate;
};
