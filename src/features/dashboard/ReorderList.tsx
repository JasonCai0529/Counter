import { type ComponentType, type RefObject, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../shared/components/Text';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  type SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { haptics } from '../../platform/haptics/haptics';
import { Icon } from '../../shared/components';
import { createStyles, radius, space, useTheme } from '../../shared/theme';
import { moveTo, orderOf, type Positions, positionsOf } from './reorder';

export const REORDER_ROW_H = 64;
const SPRING = { damping: 24, stiffness: 280, mass: 0.7 };
/** Touch and hold anywhere on a row; the grip moves at once. */
const HOLD_MS = 220;

export type ReorderItem = { id: string; title: string; detail: string };

/**
 * Edit-order mode (docs/03): drag a Counter by its grip, or touch and hold
 * anywhere on its row, and the others make room as it passes. The order is
 * reported on each drop; the parent saves it when the user taps Done.
 * VoiceOver gets Move up / Move down actions on every row instead.
 */
export function ReorderList({
  items,
  onChange,
  onDragging,
  scrollRef,
}: {
  items: ReorderItem[];
  onChange: (ids: string[]) => void;
  /** Lets the parent stop its scroll view from fighting a drag. */
  onDragging: (dragging: boolean) => void;
  /** The scroll view the grip must win against. */
  scrollRef?: RefObject<ComponentType | null>;
}) {
  const styles = useStyles();
  const ids = items.map((i) => i.id);
  const key = ids.join('\n');
  const positions = useSharedValue<Positions>(positionsOf(ids));
  // The parent's order is the truth between drags (also after a VoiceOver move).
  useEffect(() => {
    positions.value = positionsOf(key.split('\n'));
  }, [key, positions]);

  const move = (index: number, delta: number) => {
    const to = index + delta;
    if (to < 0 || to >= ids.length) return;
    haptics.selection();
    onChange(orderOf(moveTo(positionsOf(ids), ids[index]!, to)));
  };

  return (
    <View style={[styles.list, { height: items.length * REORDER_ROW_H }]}>
      {items.map((item, i) => (
        <Row
          key={item.id}
          item={item}
          index={i}
          count={items.length}
          positions={positions}
          scrollRef={scrollRef}
          onLift={() => {
            haptics.selection();
            onDragging(true);
          }}
          onDrop={(p) => {
            onDragging(false);
            onChange(orderOf(p));
          }}
          onMove={(delta) => move(i, delta)}
        />
      ))}
    </View>
  );
}

function Row({
  item,
  index,
  count,
  positions,
  scrollRef,
  onLift,
  onDrop,
  onMove,
}: {
  item: ReorderItem;
  index: number;
  count: number;
  positions: SharedValue<Positions>;
  scrollRef?: RefObject<ComponentType | null>;
  onLift: () => void;
  onDrop: (p: Positions) => void;
  onMove: (delta: number) => void;
}) {
  const styles = useStyles();
  const { color } = useTheme();
  const top = useSharedValue(index * REORDER_ROW_H);
  const lift = useSharedValue(0);
  const dragging = useSharedValue(false);
  const start = useSharedValue(0);
  const tick = () => haptics.selection();

  // Others glide to their new slot as the dragged row passes them.
  useAnimatedReaction(
    () => positions.value[item.id],
    (slot, prev) => {
      if (slot === undefined || slot === prev || dragging.value) return;
      top.value = withSpring(slot * REORDER_ROW_H, SPRING);
    },
  );

  const pan = (hold: boolean) => {
    const g = hold ? Gesture.Pan().activateAfterLongPress(HOLD_MS) : Gesture.Pan();
    if (!hold && scrollRef) g.blocksExternalGesture(scrollRef);
    return g
      .onStart(() => {
        dragging.value = true;
        start.value = top.value;
        lift.value = withTiming(1, { duration: 140 });
        runOnJS(onLift)();
      })
      .onUpdate((e) => {
        const max = (count - 1) * REORDER_ROW_H;
        const y = Math.min(Math.max(start.value + e.translationY, 0), max);
        top.value = y;
        const to = Math.round(y / REORDER_ROW_H);
        if (to !== positions.value[item.id]) {
          positions.value = moveTo(positions.value, item.id, to);
          runOnJS(tick)();
        }
      })
      .onFinalize(() => {
        if (!dragging.value) return;
        dragging.value = false;
        top.value = withSpring((positions.value[item.id] ?? 0) * REORDER_ROW_H, SPRING);
        lift.value = withTiming(0, { duration: 180 });
        runOnJS(onDrop)(positions.value);
      });
  };

  const rowStyle = useAnimatedStyle(() => ({
    top: top.value,
    zIndex: dragging.value ? 10 : 0,
    transform: [{ scale: 1 + lift.value * 0.03 }],
    shadowOpacity: lift.value * 0.16,
  }));
  // A hairline above every row but the first; hidden while lifted.
  const lineStyle = useAnimatedStyle(() => ({
    opacity: top.value > REORDER_ROW_H / 2 ? 1 - lift.value : 0,
  }));

  return (
    <GestureDetector gesture={pan(true)}>
      <Animated.View
        style={[styles.row, rowStyle]}
        accessible
        accessibilityLabel={`${item.title}, ${item.detail}, ${index + 1} of ${count}`}
        accessibilityHint="Drag, or use the actions to move it"
        accessibilityActions={[
          { name: 'moveUp', label: 'Move up' },
          { name: 'moveDown', label: 'Move down' },
        ]}
        onAccessibilityAction={(e) => onMove(e.nativeEvent.actionName === 'moveUp' ? -1 : 1)}
        testID={`reorder-row-${item.title}`}
      >
        <Animated.View style={[styles.line, lineStyle]} />
        <View style={styles.text}>
          <Text style={styles.title} numberOfLines={1}>
            {item.title}
          </Text>
          <Text style={styles.detail} numberOfLines={1}>
            {item.detail}
          </Text>
        </View>
        <GestureDetector gesture={pan(false)}>
          <View style={styles.grip} testID={`reorder-grip-${item.title}`} hitSlop={8}>
            <Icon name="grip" size={22} tint={color.textMuted} />
          </View>
        </GestureDetector>
      </Animated.View>
    </GestureDetector>
  );
}

const useStyles = createStyles(({ color, type }) => ({
  list: { borderRadius: radius.card, backgroundColor: color.card },
  row: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: REORDER_ROW_H,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: space.md,
    borderRadius: radius.card,
    backgroundColor: color.card,
    shadowColor: color.scrim,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 14,
    shadowOpacity: 0,
  },
  line: {
    position: 'absolute',
    top: 0,
    left: space.md,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: color.surface,
  },
  text: { flex: 1, gap: 1 },
  title: { ...type.bodyStrong, fontSize: 17 },
  detail: { ...type.caption, fontWeight: '500' },
  grip: { width: 56, height: REORDER_ROW_H, alignItems: 'center', justifyContent: 'center' },
}));
