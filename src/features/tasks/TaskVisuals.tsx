import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { dayHeading, shortDate } from '../../domain/period/format';
import type { TaskProgress } from '../../domain/tasks/types';
import { formatDuration } from '../../shared/formatting/duration';
import { formatValue } from '../../shared/formatting/numbers';
import { createStyles, useTheme } from '../../shared/theme';

/** "12 of 20 reps", "best 8 of 10 reps" for an in-one-go Counter. */
export function taskProgressLabel(t: Pick<TaskProgress, 'progress' | 'task' | 'counter'>): string {
  // Done or not (D-041): no number to show.
  if (t.task.checkoff || t.counter?.measure === 'check') return t.progress >= 1 ? 'Done' : 'To do';
  const best =
    t.counter?.goal === 'single' ? (t.counter.measure === 'time' ? 'longest ' : 'best ') : '';
  // Following a timer: its minutes read as time ("45m of 1h 30m").
  if (t.counter?.measure === 'time')
    return `${best}${formatDuration(t.progress)} of ${formatDuration(t.task.target)}`;
  const unit = t.task.unit ? ` ${t.task.unit}` : '';
  return `${best}${formatValue(t.progress)} of ${formatValue(t.task.target)}${unit}`;
}

/** "2 of 3 done", "All 3 done". */
export function daySummaryLine(s: { total: number; done: number }): string {
  if (s.total === 0) return 'Nothing planned yet';
  if (s.done === s.total) return s.total === 1 ? 'Done' : `All ${s.total} done`;
  return `${s.done} of ${s.total} done`;
}

/** One spoken sentence per task for VoiceOver. */
export function taskA11yLabel(t: TaskProgress): string {
  return [
    t.task.title,
    taskProgressLabel(t),
    t.done && taskProgressLabel(t) !== 'Done' ? 'done' : null,
    t.counter ? `follows ${t.counter.title}` : null,
    t.span ? `day ${t.span.day} of ${t.span.days}, until ${shortDate(t.span.endDate)}` : null,
    t.task.routineId != null ? 'repeats every day' : null,
  ]
    .filter(Boolean)
    .join(', ');
}

/**
 * A task's gauge: the ring fills along the same ramp as every Counter ring;
 * a done task closes with a check in the middle.
 */
export function TaskRing({
  fraction,
  done,
  size = 34,
}: {
  fraction: number;
  done: boolean;
  size?: number;
}) {
  const { progress: ramps } = useTheme();
  const stroke = size >= 30 ? 3.5 : 3;
  const r = size / 2 - stroke / 2 - 0.5;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, fraction));
  const tone = ramps.at(p);
  const mid = size / 2;
  return (
    <Svg width={size} height={size} accessibilityElementsHidden importantForAccessibility="no">
      <Circle cx={mid} cy={mid} r={r} stroke={ramps.track} strokeWidth={stroke} fill="none" />
      {done ? <Circle cx={mid} cy={mid} r={r - stroke / 2} fill={tone} fillOpacity={0.16} /> : null}
      {p > 0 ? (
        <Circle
          cx={mid}
          cy={mid}
          r={r}
          stroke={tone}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={c * (1 - p)}
          transform={`rotate(-90 ${mid} ${mid})`}
        />
      ) : null}
      {done ? (
        <Path
          d={`M ${size * 0.32} ${size * 0.52} L ${size * 0.45} ${size * 0.64} L ${size * 0.69} ${size * 0.38}`}
          stroke={tone}
          strokeWidth={2.4}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      ) : null}
    </Svg>
  );
}

/**
 * The day at a glance: one segment per task, each filled to its own
 * fraction. Overshooting one task never fills another's gap.
 */
export function PlanBar({
  tasks,
  height = 8,
}: {
  tasks: readonly Pick<TaskProgress, 'fraction'>[];
  height?: number;
}) {
  const styles = useStyles();
  const { progress: ramps } = useTheme();
  if (tasks.length === 0) return null;
  return (
    <View
      style={[styles.plan, { height }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {tasks.map((t, i) => (
        <View key={i} style={[styles.segment, { borderRadius: height / 2 }]}>
          {t.fraction > 0 ? (
            <View
              style={{
                width: `${Math.max(t.fraction * 100, 8)}%`,
                height: '100%',
                borderRadius: height / 2,
                backgroundColor: ramps.at(t.fraction),
              }}
            />
          ) : null}
        </View>
      ))}
    </View>
  );
}

const useStyles = createStyles(({ progress: ramps }) => ({
  plan: { flexDirection: 'row', gap: 4, alignSelf: 'stretch' },
  segment: { flex: 1, backgroundColor: ramps.track, overflow: 'hidden' },
}));

/**
 * Naming an earlier list inside a label: "yesterday’s list" reads as a
 * sentence; an older day is named by its date.
 */
export function repeatListLabel(date: string, today: string): string {
  const h = dayHeading(date, today);
  return h === 'Yesterday' ? 'Repeat yesterday’s list' : `Repeat the list from ${h}`;
}

export function addFromListLabel(date: string, today: string): string {
  const h = dayHeading(date, today);
  return h === 'Yesterday' ? 'Add from yesterday’s list' : `Add from ${h}`;
}
