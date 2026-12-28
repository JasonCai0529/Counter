/**
 * One error model for the app (docs/05). Each code carries a calm,
 * user-presentable message; the `cause` is kept for diagnostics only.
 * Meaningful failures surface through this type — never through a bare
 * console.warn followed by pretending the operation succeeded.
 */
export type AppErrorCode =
  | 'db_init_failed'
  | 'db_migration_failed'
  | 'db_too_new'
  | 'progress_write_failed'
  | 'counter_not_found'
  | 'counter_inactive'
  | 'entry_not_found'
  | 'mode_locked'
  | 'task_not_found'
  | 'task_past'
  | 'task_future'
  | 'task_linked'
  | 'task_has_progress'
  | 'task_limit'
  | 'validation'
  | 'reward_install_failed'
  | 'reward_rejected'
  | 'backup_failed'
  | 'restore_invalid'
  | 'restore_failed'
  | 'notification_permission_denied'
  | 'notification_schedule_failed'
  | 'unknown';

const DEFAULT_MESSAGES: Record<AppErrorCode, string> = {
  db_init_failed: 'Counter couldn’t open its data. Your progress hasn’t been deleted.',
  db_migration_failed:
    'Counter couldn’t finish updating your data. Nothing was deleted — please try again.',
  db_too_new: 'This data was written by a newer version of Counter. Please update the app.',
  progress_write_failed: 'That progress couldn’t be saved. Your total has been corrected.',
  counter_not_found: 'This Counter no longer exists.',
  counter_inactive: 'This Counter is not active. Restore it to add progress.',
  entry_not_found: 'That entry no longer exists.',
  mode_locked: 'The counting mode can’t change once progress has been recorded.',
  task_not_found: 'This task no longer exists.',
  task_past: 'Lists from earlier days are kept as they were.',
  task_future: 'This task starts on a later day. Log it then.',
  task_linked: 'This task follows a Counter. Add progress on the Counter.',
  task_has_progress:
    'This task already has progress of its own. Add a new task to follow a Counter.',
  task_limit: 'Today’s list is full. Finish or remove a task first.',
  validation: 'Please check the highlighted value.',
  reward_install_failed: 'That reward couldn’t be saved. Your previous reward is unchanged.',
  reward_rejected: 'That file can’t be used as a reward.',
  backup_failed: 'The backup couldn’t be created. Nothing was changed.',
  restore_invalid: 'This file can’t be restored.',
  restore_failed: 'The restore didn’t complete. Your existing data was kept.',
  notification_permission_denied:
    'Notifications are turned off for Counter. You can allow them in iOS Settings.',
  notification_schedule_failed: 'Reminders couldn’t be scheduled. Please try again.',
  unknown: 'Something went wrong.',
};

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly userMessage: string;
  override readonly cause?: unknown;

  constructor(
    code: AppErrorCode,
    options: { userMessage?: string; cause?: unknown; detail?: string } = {},
  ) {
    super(options.detail ?? code);
    this.name = 'AppError';
    this.code = code;
    this.userMessage = options.userMessage ?? DEFAULT_MESSAGES[code];
    this.cause = options.cause;
  }
}

export function isAppError(e: unknown, code?: AppErrorCode): e is AppError {
  return e instanceof AppError && (code == null || e.code === code);
}

export function toAppError(e: unknown, fallback: AppErrorCode = 'unknown'): AppError {
  if (e instanceof AppError) return e;
  return new AppError(fallback, { cause: e, detail: e instanceof Error ? e.message : String(e) });
}

export function userMessageOf(e: unknown, fallback: AppErrorCode = 'unknown'): string {
  return toAppError(e, fallback).userMessage;
}
