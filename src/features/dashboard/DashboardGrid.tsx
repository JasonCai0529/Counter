import { type ReactNode, useState } from 'react';
import { type LayoutChangeEvent, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  LinearTransition,
  runOnJS,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import type { DashboardCounter } from '../../data/queries/readModels';
import { haptics } from '../../platform/haptics/haptics';
import { createStyles, radius, SCREEN_PADDING, space } from '../../shared/theme';
import { CounterTile } from './CounterTile';
import { type Frame, moveId, slotAt } from './reorder';

/** Space between tiles, across and down. */
const GAP = space.sm;
/** Touch and hold this long (ms) to lift a tile; moving sooner scrolls instead. */
const HOLD_MS = 300;
/** A lifted tile grows a touch; the full-width hero shrinks so it handles like a tile. */
const LIFT_SCALE = 1.04;
const HERO_LIFT_SCALE = 0.72;
const LAND_MS = 220;
const SETTLE = { damping: 22, stiffness: 260, mass: 0.8 };
/** Tiles glide to their new places as a lifted tile passes them. */
const GLIDE = LinearTransition.springify().damping(24).stiffness(240).mass(0.8);

/** The grid's measured width, kept between visits. */
let knownWidth = 0;

/**
 * The Dashboard's Counters: the first as the full-width hero, the rest two
 * to a row. Touch and hold a tile to lift it, drag it to a new place (the
 * others make room, and a tile moved to the front becomes the hero), and let
 * go to keep that order. A tap still opens the Counter and a quick swipe
 * still scrolls. VoiceOver gets Move earlier / Move later actions instead.
 */
export function DashboardGrid({
  items,
  sweep,
  onOpen,
  onReorder,
  onDragging,
}: {
  items: DashboardCounter[];
  /** Play the Dashboard's entrance on the gauges. */
  sweep: boolean;
  onOpen: (id: string) => void;
  /** Saves a new order; the grid shows it until the Dashboard reloads with it. */
  onReorder: (ids: string[]) => Promise<void>;
  /** Lets the parent stop its scroll view while a tile is lifted. */
  onDragging: (dragging: boolean) => void;
}) {
  const styles = useStyles();
  // The grid spans the screen inside its padding; start from that so tiles
  // have their size on the first frame, and let the measured width confirm it.
  const screen = useWindowDimensions().width;
  const [width, setWidth] = useState(() => knownWidth || screen - 2 * SCREEN_PADDING);
  const ids = items.map((c) => c.counter.id);
  const idsKey = ids.join('\n');
  // The order on screen while a tile is lifted, and after a drop until the
  // Dashboard reloads with the saved order (it was made from the order then on
  // screen, `base`; once the Dashboard's order moves on, it has done its job).
  const [preview, setPreview] = useState<{ ids: string[]; base: string } | null>(null);
  const [lifted, setLifted] = useState<string | null>(null);
  const order = preview && (lifted || preview.base === idsKey) ? preview.ids : ids;
  const show = (next: string[]) => setPreview({ ids: next, base: idsKey });
  const byId = new Map(items.map((c) => [c.counter.id, c]));
  const canMove = items.length > 1;

  // Each slot's frame in the grid, published to the UI thread between drags.
  const [layouts] = useState(() => new Map<string, Frame>());
  const frames = useSharedValue<Frame[]>([]);
  const framesOrder = useSharedValue<string[]>([]);
  const dragging = useSharedValue(false);
  const publish = () => {
    if (dragging.get()) return;
    const next = order.map((id) => layouts.get(id));
    if (next.every((f): f is Frame => !!f)) {
      frames.set(next);
      framesOrder.set(order);
    }
  };

  // The lifted tile: a copy that follows the finger above the grid.
  const startFrames = useSharedValue<Frame[]>([]);
  const order0 = useSharedValue<string[]>([]);
  const slot = useSharedValue(-1);
  const grab = useSharedValue({ x: 0, y: 0 });
  const pos = useSharedValue({ x: 0, y: 0 });
  const lift = useSharedValue(0);
  const scale = useSharedValue(1);
  // Where the finger holds the copy, from its top-left: it scales around this point.
  const anchor = useSharedValue({ x: 0, y: 0 });
  const fade = useSharedValue(1);
  const liftedId = useSharedValue('');
  const [floating, setFloating] = useState<{ id: string; frame: Frame; hero: boolean } | null>(
    null,
  );

  const onLift = (id: string, frame: Frame, hero: boolean) => {
    haptics.selection();
    setFloating({ id, frame, hero });
    setLifted(id);
    show(order);
    onDragging(true);
  };
  const onMove = (next: string[]) => {
    haptics.selection();
    show(next);
  };
  const onDrop = (next: string[], changed: boolean) => {
    setLifted(null);
    onDragging(false);
    if (!changed) {
      setPreview(null);
      return;
    }
    show(next);
    onReorder(next).catch(() => setPreview(null));
  };
  const onLanded = () => setFloating(null);

  /** Move the lifted copy with the finger, and the tile's slot to the one under it. */
  const follow = (dx: number, dy: number, live: boolean) => {
    'worklet';
    const id = liftedId.get();
    const all = startFrames.get();
    const frame = all[order0.get().indexOf(id)];
    if (!frame || slot.get() < 0) return;
    pos.set({ x: frame.x + dx, y: frame.y + dy });
    const to = slotAt(all, grab.get().x + dx, grab.get().y + dy);
    if (to >= 0 && to !== slot.get()) {
      slot.set(to);
      if (live) runOnJS(onMove)(moveId(order0.get(), id, to));
    }
  };

  // One gesture on the whole grid, which never moves: a tile's own view is
  // moved as the order changes, and moving a view ends the touch on it.
  const drag = Gesture.Pan()
    .enabled(canMove)
    .activateAfterLongPress(HOLD_MS)
    .onStart((e) => {
      const all = frames.get();
      const from = slotAt(all, e.x, e.y);
      const id = framesOrder.get()[from];
      const frame = all[from];
      if (from < 0 || !id || !frame) return;
      dragging.set(true);
      startFrames.set(all);
      order0.set(framesOrder.get());
      slot.set(from);
      grab.set({ x: e.x, y: e.y });
      pos.set({ x: frame.x, y: frame.y });
      liftedId.set(id);
      fade.set(1);
      anchor.set({ x: e.x - frame.x, y: e.y - frame.y });
      scale.set(1);
      scale.set(withTiming(from === 0 ? HERO_LIFT_SCALE : LIFT_SCALE, { duration: 140 }));
      lift.set(withTiming(1, { duration: 140 }));
      runOnJS(onLift)(id, frame, from === 0);
    })
    .onUpdate((e) => {
      follow(e.translationX, e.translationY, true);
    })
    // The release point counts too: a quick flick can let go past the last move.
    .onEnd((e) => {
      follow(e.translationX, e.translationY, false);
    })
    .onFinalize(() => {
      const id = liftedId.get();
      if (slot.get() < 0 || id === '') return;
      const to = slot.get();
      const target = startFrames.get()[to];
      const next = moveId(order0.get(), id, to);
      const changed = next.join('\n') !== order0.get().join('\n');
      slot.set(-1);
      liftedId.set('');
      dragging.set(false);
      // Land: the tile shows in its new slot while the copy settles onto it, at
      // that slot's width (never larger than itself), and fades.
      const own = startFrames.get()[order0.get().indexOf(id)];
      if (target && own) {
        const end = Math.min(1, target.width / own.width);
        const a = anchor.get();
        pos.set(
          withSpring({ x: target.x - a.x * (1 - end), y: target.y - a.y * (1 - end) }, SETTLE),
        );
        scale.set(withTiming(end, { duration: LAND_MS }));
      }
      lift.set(withTiming(0, { duration: LAND_MS }));
      fade.set(
        withTiming(0, { duration: LAND_MS }, (done) => {
          if (done) runOnJS(onLanded)();
        }),
      );
      runOnJS(onDrop)(next, changed);
    });

  const floatStyle = useAnimatedStyle(() => ({
    transform: [
      // Scaled from the top-left, shifted so the point under the finger stays put.
      { translateX: pos.get().x + anchor.get().x * (1 - scale.get()) },
      { translateY: pos.get().y + anchor.get().y * (1 - scale.get()) },
      { scale: scale.get() },
    ],
    transformOrigin: [0, 0, 0],
    opacity: fade.get(),
    shadowOpacity: lift.get() * 0.18,
  }));

  const half = (width - GAP) / 2;
  const floatingItem = floating ? byId.get(floating.id) : undefined;

  return (
    <View style={styles.grid}>
      <GestureDetector gesture={drag}>
        <View
          style={styles.wrap}
          onLayout={(e: LayoutChangeEvent) => {
            const w = e.nativeEvent.layout.width;
            if (w !== width) {
              knownWidth = w;
              setWidth(w);
            }
          }}
        >
          {order.map((id, index) => {
            const item = byId.get(id);
            if (!item) return null;
            const hero = index === 0;
            return (
              <Slot
                key={id}
                id={id}
                hero={hero}
                width={hero ? width : half}
                liftedId={liftedId}
                onLayout={(f) => {
                  layouts.set(id, f);
                  publish();
                }}
              >
                <CounterTile
                  item={item}
                  hero={hero}
                  sweep={sweep}
                  onPress={() => onOpen(id)}
                  accessibilityActions={
                    canMove
                      ? [
                          ...(index > 0 ? [{ name: 'moveEarlier', label: 'Move earlier' }] : []),
                          ...(index < order.length - 1
                            ? [{ name: 'moveLater', label: 'Move later' }]
                            : []),
                        ]
                      : undefined
                  }
                  onAccessibilityAction={(action) => {
                    const next = moveId(order, id, index + (action === 'moveEarlier' ? -1 : 1));
                    haptics.selection();
                    show(next);
                    onReorder(next).catch(() => setPreview(null));
                  }}
                />
              </Slot>
            );
          })}
          {floating && floatingItem ? (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.floating,
                { width: floating.frame.width, height: floating.frame.height },
                floatStyle,
              ]}
            >
              <CounterTile item={floatingItem} hero={floating.hero} onPress={() => {}} />
            </Animated.View>
          ) : null}
        </View>
      </GestureDetector>
    </View>
  );
}

/** One place in the grid; shows a soft hole while its tile is lifted. */
function Slot({
  id,
  hero,
  width,
  liftedId,
  onLayout,
  children,
}: {
  id: string;
  hero: boolean;
  width: number;
  liftedId: SharedValue<string>;
  onLayout: (frame: Frame) => void;
  children: ReactNode;
}) {
  const styles = useStyles();
  const tileStyle = useAnimatedStyle(() => ({ opacity: liftedId.get() === id ? 0 : 1 }));
  const holeStyle = useAnimatedStyle(() => ({
    opacity: liftedId.get() === id ? 1 : 0,
  }));
  return (
    <Animated.View
      layout={GLIDE}
      style={{ width }}
      onLayout={(e) => onLayout(e.nativeEvent.layout)}
    >
      <Animated.View
        pointerEvents="none"
        style={[styles.hole, hero ? styles.heroHole : null, holeStyle]}
      />
      <Animated.View style={[styles.fill, tileStyle]}>{children}</Animated.View>
    </Animated.View>
  );
}

const useStyles = createStyles(({ color }) => ({
  grid: { paddingHorizontal: SCREEN_PADDING },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', rowGap: GAP, columnGap: GAP },
  fill: { flex: 1 },
  hole: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: radius.card,
    backgroundColor: color.surface,
  },
  // The hero tile's corner radius (CounterTile).
  heroHole: { borderRadius: 26 },
  floating: {
    position: 'absolute',
    top: 0,
    left: 0,
    zIndex: 10,
    shadowColor: color.scrim,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
}));
