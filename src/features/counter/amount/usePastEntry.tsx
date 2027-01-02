import { Toast, type ToastHandle, UndoBar, type UndoBarHandle } from '../../../shared/components';
import { useCallback, useRef, useState } from 'react';

import type { PastOutcome } from '../../../data/repositories/progressRepository';
import type { Counter } from '../../../domain/counter/types';
import type { CalendarDate } from '../../../domain/period/calendarDate';
import { dayHeading } from '../../../domain/period/format';
import { clampDay, pastLoggableRange } from '../../../domain/progress/past';
import { haptics } from '../../../platform/haptics/haptics';
import { useCounterServices } from '../../../services/useCounterServices';
import { userMessageOf } from '../../../shared/errors/AppError';
import { formatDelta, formatValue } from '../../../shared/formatting/numbers';
import { useToday } from '../../../shared/hooks/useToday';
import { PastEntrySheet, type PastSubmission } from './PastEntrySheet';
import { amountText, entryText } from '../../../shared/formatting/measure';

/** Beside Undo, short enough to fit: the day is the news. */
function pastAddedLabel(counter: Counter, s: PastSubmission, today: CalendarDate): string {
  if (counter.measure === 'check') return `Marked done: ${dayHeading(s.localDate, today)}`;
  const what =
    counter.measure === 'time'
      ? counter.goal === 'single'
        ? `a session of ${amountText(counter, s.value)}`
        : entryText(counter, s.value)
      : counter.goal === 'single' && counter.target != null
        ? `an attempt of ${formatValue(s.value)}${counter.unit ? ` ${counter.unit}` : ''}`
        : formatDelta(s.value, counter.unit);
  return `${what} for ${dayHeading(s.localDate, today)}`;
}

/**
 * The earlier-day sheet (D-036) and its save, for any screen that offers it.
 * `open(day)` starts on that day, clamped to the days that may be logged;
 * `canLog` is false when there are none (first period, lifetime, inactive).
 */
export function usePastEntry(
  counter: Counter,
  onRecorded: (outcome: PastOutcome, s: PastSubmission, today: CalendarDate) => void,
) {
  const services = useCounterServices();
  const today = useToday();
  const range = pastLoggableRange(counter, today);
  const [state, setState] = useState<{ day: CalendarDate; session: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const first = range?.first;
  const last = range?.last;
  const open = useCallback(
    (day?: CalendarDate) => {
      if (!first || !last) return;
      haptics.selection();
      setError(null);
      setState((p) => ({ day: clampDay(day ?? last, { first, last }), session: (p?.session ?? 0) + 1 }));
    },
    [first, last],
  );

  const submit = async (s: PastSubmission) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const outcome = await services.recordPast({ counterId: counter.id, ...s });
      setState(null);
      onRecorded(outcome, s, today);
    } catch (e) {
      setError(userMessageOf(e));
    } finally {
      setBusy(false);
    }
  };

  /**
   * Records straight away, without the sheet: the past-day page's own Add
   * (D-048). Rejects on failure; the caller says so.
   */
  const record = useCallback(
    async (s: PastSubmission) => {
      const outcome = await services.recordPast({ counterId: counter.id, ...s });
      onRecorded(outcome, s, today);
      return outcome;
    },
    [services, counter.id, onRecorded, today],
  );

  const sheet =
    state && range ? (
      <PastEntrySheet
        key={state.session}
        counter={counter}
        today={today}
        range={range}
        initialDay={state.day}
        busy={busy}
        error={error}
        onCancel={() => setState(null)}
        onSubmit={submit}
      />
    ) : null;

  return { canLog: range != null, range, open, record, sheet };
}

/**
 * usePastEntry for screens without an Add button (History): a saved entry
 * gets the same Undo bar the Counter screen shows.
 */
export function usePastEntryWithUndo(counter: Counter, topOffset: number) {
  const services = useCounterServices();
  const undoRef = useRef<UndoBarHandle>(null);
  const toastRef = useRef<ToastHandle>(null);
  const added = useRef<string[] | null>(null);
  const past = usePastEntry(counter, (outcome, s, today) => {
    haptics.selection();
    added.current = outcome.entryIds;
    undoRef.current?.show(pastAddedLabel(counter, s, today));
  });
  const onUndo = () => {
    const ids = added.current;
    added.current = null;
    if (ids) services.undoPast(counter.id, ids).catch((e: unknown) => toastRef.current?.show(userMessageOf(e), 'error'));
  };
  const overlay = (
    <>
      {past.sheet}
      <UndoBar ref={undoRef} onUndo={onUndo} topOffset={topOffset} />
      <Toast ref={toastRef} topInset={topOffset - 8} />
    </>
  );
  const fail = (e: unknown) => toastRef.current?.show(userMessageOf(e, 'progress_write_failed'), 'error');
  return { canLog: past.canLog, range: past.range, open: past.open, record: past.record, fail, overlay };
}
