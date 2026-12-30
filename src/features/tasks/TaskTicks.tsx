import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
} from 'react-native-reanimated';

import type { TaskProgress } from '../../domain/tasks/types';
import { useTheme } from '../../shared/theme';

const HEIGHT = 44;
const REST = 0.4;
const SPRING = { damping: 11, stiffness: 260, mass: 0.7 };

/**
 * Today's list as the app's dial marks: one tall mark per task. A done task
 * stands full height in its place along the progress colours; a started one
 * rises part way; an untouched one waits as a short grey stub. Marks spring
 * when they change, and ripple once, left to right, when the last one lands.
 */
export function TaskTicks({
  tasks,
  celebrate,
}: {
  tasks: readonly Pick<TaskProgress, 'done' | 'fraction'>[];
  celebrate: boolean;
}) {
  const { progress: ramps } = useTheme();
  const n = tasks.length;
  return (
    <View
      style={styles.row}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {tasks.map((t, i) => (
        <Tick
          key={i}
          index={i}
          tone={ramps.at(n === 1 ? 1 : (i + 1) / n)}
          done={t.done}
          fraction={Math.max(0, Math.min(1, t.fraction))}
          celebrate={celebrate}
        />
      ))}
    </View>
  );
}

function Tick({
  index,
  tone,
  done,
  fraction,
  celebrate,
}: {
  index: number;
  tone: string;
  done: boolean;
  fraction: number;
  celebrate: boolean;
}) {
  const { progress: ramps } = useTheme();
  const level = done ? 1 : REST + (1 - REST) * 0.6 * fraction;
  const scale = useSharedValue(level);
  useEffect(() => {
    scale.set(withSpring(level, SPRING));
  }, [level, scale]);
  useEffect(() => {
    if (!celebrate) return;
    scale.set(withDelay(index * 70, withSequence(withSpring(1.14, SPRING), withSpring(1, SPRING))));
  }, [celebrate, index, scale]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: (HEIGHT * (1 - scale.get())) / 2 }, { scaleY: scale.get() }],
  }));
  return (
    <Animated.View
      style={[
        styles.tick,
        {
          backgroundColor: done || fraction > 0 ? tone : ramps.track,
          opacity: done || fraction === 0 ? 1 : 0.5,
        },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, height: HEIGHT, alignItems: 'flex-end' },
  tick: { flex: 1, height: HEIGHT, borderRadius: 7 },
});
