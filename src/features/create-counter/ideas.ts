import type { IconName } from '../../shared/components';
import type { CountStyle } from './CreateCounterScreen';

export type CounterIdea = {
  key: string;
  title: string;
  /** What it counts, as the card says it. */
  detail: string;
  icon: IconName;
  style: CountStyle;
  unit: string;
};

/**
 * Starting points on the empty Dashboard. Each one opens the wizard already
 * filled in; every answer can still be changed.
 */
export const COUNTER_IDEAS: CounterIdea[] = [
  {
    key: 'reading',
    title: 'Reading',
    detail: 'Pages read',
    icon: 'book',
    style: 'amount',
    unit: 'pages',
  },
  {
    key: 'exercise',
    title: 'Exercise',
    detail: 'Workouts completed',
    icon: 'dumbbell',
    style: 'tap',
    unit: 'workouts',
  },
  {
    key: 'practice',
    title: 'Practice',
    detail: 'Minutes practiced',
    icon: 'stopwatch',
    style: 'timer',
    unit: '',
  },
  {
    key: 'job-search',
    title: 'Job search',
    detail: 'Applications sent',
    icon: 'briefcase',
    style: 'tap',
    unit: 'applications',
  },
];

export function ideaByKey(key: string | undefined): CounterIdea | undefined {
  return COUNTER_IDEAS.find((i) => i.key === key);
}
