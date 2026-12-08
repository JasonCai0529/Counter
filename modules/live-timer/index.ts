import { requireOptionalNativeModule } from 'expo';

/** One running timer, as the database has it. */
export type RunningTimer = { counterId: string; title: string; startedAt: number };

type NativeLiveTimer = {
  isEnabled(): boolean;
  sync(timers: RunningTimer[]): Promise<number>;
};

/**
 * The ActivityKit bridge (D-044). Absent in tests and anywhere the native
 * module isn't built in; callers treat that as "nothing to show".
 */
export const LiveTimerNative = requireOptionalNativeModule<NativeLiveTimer>('CounterLiveTimer');
