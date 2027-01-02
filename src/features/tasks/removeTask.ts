import { Alert } from 'react-native';

import { localDateOf } from '../../domain/period/calendarDate';
import { runRange } from '../../domain/period/format';
import type { TaskProgress } from '../../domain/tasks/types';

/** What removing a task should do: just today, or every day from now on. */
export type RemoveChoice = 'today' | 'stop' | null;

/**
 * One prompt for every way of removing a task (editor button, swipe). A task
 * that repeats every day asks whether it should come back tomorrow (D-046).
 * A one-off with nothing logged goes without a question; one with progress
 * of its own says what goes with it.
 */
export function askRemoveTask(item: TaskProgress): Promise<RemoveChoice> {
  const { task, counter } = item;
  const keeps = counter ? ` ${counter.title} keeps all of its progress.` : '';
  const dayWord = task.localDate === localDateOf(Date.now()) ? 'today' : 'that day';
  // A run of several days is one task: it leaves every day of the run (D-051).
  if (task.endDate != null) {
    const range = runRange(task.localDate, task.endDate);
    const own = !counter && item.entries.length > 0 ? ', with the progress logged on it' : '';
    return ask(task.title, `It comes off every day of its run, ${range}${own}.${keeps}`, [REMOVE]);
  }
  if (task.routineId != null) {
    return ask(task.title, `It repeats every day.${keeps}`, [
      { text: `Remove from ${dayWord}`, choice: 'today' },
      { text: 'Stop repeating', choice: 'stop', destructive: true },
    ]);
  }
  if (counter || item.entries.length === 0) return Promise.resolve('today');
  const list = dayWord === 'today' ? 'today’s' : 'that day’s';
  return ask(task.title, `It comes off ${list} list, with the progress logged on it.`, [REMOVE]);
}

type Answer = { text: string; choice: RemoveChoice; destructive?: boolean };
const REMOVE: Answer = { text: 'Remove task', choice: 'today', destructive: true };

/** Resolves to the chosen answer, or null when cancelled. */
function ask(title: string, message: string, answers: Answer[]): Promise<RemoveChoice> {
  return new Promise((resolve) => {
    Alert.alert(
      `Remove ${title}?`,
      message,
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(null) },
        ...answers.map(({ text, choice, destructive }) => ({
          text,
          style: destructive ? ('destructive' as const) : undefined,
          onPress: () => resolve(choice),
        })),
      ],
      { cancelable: true, onDismiss: () => resolve(null) },
    );
  });
}
