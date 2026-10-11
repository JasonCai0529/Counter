import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import {
  type CalendarDate,
  localDateOf,
  startOfLocalDate,
  addDays,
} from '../../domain/period/calendarDate';

/**
 * Today's local calendar date, kept current across midnight and when the app
 * returns to the foreground (time zone or clock may have changed meanwhile).
 * Query keys include it, so a new day naturally reads fresh totals.
 */
export function useToday(): CalendarDate {
  const [today, setToday] = useState(() => localDateOf(Date.now()));
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      const now = Date.now();
      const current = localDateOf(now);
      setToday(current);
      const next = startOfLocalDate(addDays(current, 1)) - now + 500;
      // Never trust one long timer across sleep: also re-check every minute.
      timer = setTimeout(schedule, Math.min(Math.max(next, 1000), 60_000));
    };
    schedule();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setToday(localDateOf(Date.now()));
    });
    return () => {
      if (timer) clearTimeout(timer);
      sub.remove();
    };
  }, []);
  return today;
}
