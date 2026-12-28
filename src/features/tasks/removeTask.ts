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
    return new Promise((resolve) => {
      Alert.alert(
        `Remove ${task.title}?`,
        `It comes off every day of its run, ${range}${own}.${keeps}`,
        [
          { text: 'Cancel', style: 'cancel', onPress: () => resolve(null) },
          { text: 'Remove task', style: 'destructive', onPress: () => resolve('today') },
        ],
        { cancelable: true, onDismiss: () => resolve(null) },
      );
    });
  }
  if (task.routineId != null) {
    return new Promise((resolve) => {
      Alert.alert(
        `Remove ${task.title}?`,
        `It repeats every day.${keeps}`,
        [
          { text: 'Cancel', style: 'cancel', onPress: () => resolve(null) },
          { text: `Remove from ${dayWord}`, onPress: () => resolve('today') },
          { text: 'Stop repeating', style: 'destructive', onPress: () => resolve('stop') },
        ],
        { cancelable: true, onDismiss: () => resolve(null) },
      );
    });
  }
  if (counter || item.entries.length === 0) return Promise.resolve('today');
  return new Promise((resolve) => {
    Alert.alert(
      `Remove ${task.title}?`,
      `It comes off ${dayWord === 'today' ? 'today’s' : 'that day’s'} list, with the progress logged on it.`,
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(null) },
        { text: 'Remove task', style: 'destructive', onPress: () => resolve('today') },
      ],
      { cancelable: true, onDismiss: () => resolve(null) },
    );
  });
}
