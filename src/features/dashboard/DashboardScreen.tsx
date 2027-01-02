import { useQueryClient } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../../shared/components/Text';
import { ScrollView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { DashboardReadModel } from '../../data/queries/readModels';
import { calendarLeaf, PERIOD_THIS, weekdayLong } from '../../domain/period/format';
import { haptics } from '../../platform/haptics/haptics';
import { useDashboard, useTaskDay } from '../../services/queries';
import { useDb } from '../../services/DatabaseProvider';
import { refreshAfterWrites, useCounterServices } from '../../services/useCounterServices';
import {
  CalendarLeaf,
  ErrorState,
  Icon,
  IconButton,
  type IconName,
  LoadingState,
  SafeArea,
  TextButton,
} from '../../shared/components';
import { amountOfTarget } from '../../shared/formatting/measure';
import { userMessageOf } from '../../shared/errors/AppError';
import { useToday } from '../../shared/hooks/useToday';
import { createStyles, SCREEN_PADDING, space, useTheme } from '../../shared/theme';
import { ActivityCard } from './ActivityCard';
import { DashboardGrid } from './DashboardGrid';
import { EdgeFade } from './EdgeFade';
import { EmptyDashboard } from './EmptyDashboard';
import { ReorderList } from './ReorderList';
import { TodayTasksCard } from './TodayTasksCard';
import { summarySentence } from './summary';

export { summarySentence } from './summary';

/** The gauges sweep in once per launch, as the intro fades; not on every return. */
let sweptThisLaunch = false;

export function DashboardScreen() {
  const styles = useStyles();
  const { type } = useTheme();
  const query = useDashboard();
  const tasks = useTaskDay();
  const db = useDb();
  const qc = useQueryClient();
  const firstFocus = useRef(true);
  // Back from anywhere: re-read once pending writes land. Tiles must always
  // match their Counter; a few local reads cost far less than a stale tile.
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      void refreshAfterWrites(db, qc);
    }, [db, qc]),
  );
  const services = useCounterServices();
  const [reordering, setReordering] = useState(false);
  const [order, setOrder] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const data = query.data;
  const today = useToday();
  const insets = useSafeAreaInsets();
  const [sweep] = useState(() => !sweptThisLaunch);
  useEffect(() => {
    sweptThisLaunch = true;
  }, []);

  // Snapshot the current order on the way in; save it on the way out.
  const startReorder = () => {
    if (!data || data.counters.length < 2) return;
    haptics.selection();
    setOrder(data.counters.map((c) => c.counter.id));
    setReordering(true);
    // The Counters may be scrolled down; the list starts at its top.
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };
  const finishReorder = async () => {
    try {
      await services.reorder(order);
    } catch {
      // Order unchanged on failure; the query refetch shows the truth.
    }
    haptics.selection();
    setDragging(false);
    setReordering(false);
  };

  // Today's page: it fills as Counters move, and gets its check once all have.
  const leaf = calendarLeaf(data?.today ?? today, data?.today ?? today);
  const s = data?.summary;
  const moved = s && s.activeCount > 0 ? s.progressedToday / s.activeCount : 0;
  const header = (
    <View style={styles.header}>
      <View
        testID={s && s.activeCount > 0 ? 'today-summary' : undefined}
        accessible
        accessibilityRole="summary"
        accessibilityLabel={`${leaf.spoken}. ${s && s.activeCount > 0 ? summarySentence(s) : ''}`.trim()}
      >
        <CalendarLeaf
          band={leaf.month}
          body={leaf.day}
          fraction={moved}
          done={!!s && s.activeCount > 0 && s.progressedToday === s.activeCount}
          torn={false}
          muted={false}
          size="xl"
        />
      </View>
      <View style={styles.titleCol}>
        <Text style={styles.date} importantForAccessibility="no" accessibilityElementsHidden>
          {weekdayLong(data?.today ?? today)}
        </Text>
        <Text
          style={type.largeTitle}
          accessibilityRole="header"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
        >
          Counter
        </Text>
      </View>
      <View style={styles.actions}>
        {reordering ? (
          <TextButton label="Done" testID="reorder-done" onPress={() => void finishReorder()} />
        ) : (
          <IconButton
            icon="plus"
            soft
            onPress={() => router.push('/counter/new')}
            accessibilityLabel="Create a Counter"
            testID="create-counter"
          />
        )}
      </View>
    </View>
  );

  if (query.isPending) {
    return (
      <SafeArea style={styles.screen} edges={['top']}>
        {header}
        <LoadingState label="Loading Counters" />
      </SafeArea>
    );
  }
  if (query.isError || !data) {
    return (
      <SafeArea style={styles.screen} edges={['top']}>
        {header}
        <View style={styles.pad}>
          <ErrorState body={userMessageOf(query.error)} onRetry={() => query.refetch()} />
        </View>
      </SafeArea>
    );
  }

  const empty = data.counters.length === 0;
  const byId = new Map(data.counters.map((c) => [c.counter.id, c]));
  const ordered = reordering
    ? order.map((id) => byId.get(id)).filter((c): c is NonNullable<typeof c> => !!c)
    : data.counters;

  // The header and the dock stay put; only the Counters between them scroll.
  return (
    <SafeArea style={styles.screen} edges={['top']}>
      {header}
      <View style={styles.section}>
        <ScrollView
          ref={scrollRef}
          testID="counters-scroll"
          contentContainerStyle={styles.scroll}
          scrollEnabled={!dragging}
        >
          {empty ? (
            <EmptyDashboard tasks={tasks.data} pastCount={data.pastCount} />
          ) : reordering ? (
            <>
              <Text style={styles.reorderHint}>
                Drag Counters into the order that matters to you.
              </Text>
              <View style={styles.pad}>
                <ReorderList
                  items={ordered.map((c) => ({
                    id: c.counter.id,
                    title: c.counter.title,
                    detail: reorderDetail(c),
                  }))}
                  onChange={setOrder}
                  onDragging={setDragging}
                  scrollRef={scrollRef}
                />
              </View>
            </>
          ) : (
            <DashboardGrid
              items={data.counters}
              sweep={sweep}
              onOpen={(id) => router.push(`/counter/${id}`)}
              onReorder={(ids) => services.reorder(ids)}
              onDragging={setDragging}
            />
          )}
        </ScrollView>
        <EdgeFade edge="top" />
        {!empty && !reordering ? <EdgeFade edge="bottom" /> : null}
      </View>

      {!empty && !reordering ? (
        <View
          testID="dashboard-dock"
          style={[styles.dock, { paddingBottom: Math.max(insets.bottom, space.sm) }]}
        >
          {tasks.data ? (
            <TodayTasksCard day={tasks.data} onPress={() => router.push('/tasks')} />
          ) : null}
          {data.latestActivity ? (
            <ActivityCard
              latest={data.latestActivity}
              today={data.today}
              onPress={() => router.push('/activity')}
            />
          ) : null}
          <View style={styles.bar}>
            {data.counters.length > 1 ? (
              <BarLink
                icon="order"
                label="Edit order"
                onPress={startReorder}
                testID="edit-order-link"
              />
            ) : null}
            <BarLink
              icon="archive"
              label="Past Counters"
              count={data.pastCount}
              onPress={() => router.push('/past')}
              testID="past-link"
            />
            <BarLink
              icon="gear"
              label="Settings"
              onPress={() => router.push('/settings')}
              testID="settings-link"
            />
          </View>
        </View>
      ) : null}
    </SafeArea>
  );
}

/** "3 of 5 sessions, today": where each Counter stands, so rows are easy to tell apart. */
function reorderDetail({ counter, currentTotal }: DashboardReadModel['counters'][number]): string {
  const running = counter.timerStartedAt != null ? ', timer running' : '';
  return `${amountOfTarget(counter, currentTotal)}, ${PERIOD_THIS[counter.period].toLowerCase()}${running}`;
}

/** One item of the bottom bar, styled like the Counter screen's History/Statistics bar. */
function BarLink({
  icon,
  label,
  count = 0,
  onPress,
  testID,
}: {
  icon: IconName;
  label: string;
  /** Shown as a small badge on the icon when there is something inside. */
  count?: number;
  onPress: () => void;
  testID: string;
}) {
  const styles = useStyles();
  const { color } = useTheme();
  return (
    <Pressable
      style={({ pressed }) => [styles.barItem, pressed && styles.barPressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={count > 0 ? `${label}, ${count}` : label}
      testID={testID}
    >
      <View>
        <Icon name={icon} size={19} tint={color.accent} strokeWidth={2} />
        {count > 0 ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText} maxFontSizeMultiplier={1}>
              {count > 99 ? '99+' : count}
            </Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.barText} maxFontSizeMultiplier={1.1}>
        {label}
      </Text>
    </Pressable>
  );
}

const useStyles = createStyles(({ color, type }) => ({
  screen: { flex: 1, backgroundColor: color.background },
  section: { flex: 1 },
  scroll: { paddingTop: space.md, paddingBottom: space.lg, gap: space.xl },
  dock: { paddingHorizontal: SCREEN_PADDING, paddingTop: space.xs, gap: space.xs },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: space.sm,
  },
  titleCol: { flex: 1, minWidth: 0, gap: 0 },
  /** A little inside the cards' right edge. */
  actions: { marginRight: space.xs },
  date: { ...type.secondary },
  reorderHint: { ...type.secondary, paddingHorizontal: SCREEN_PADDING, marginTop: -space.xs },
  pad: { paddingHorizontal: SCREEN_PADDING },
  bar: { flexDirection: 'row', padding: 4, borderRadius: 18, backgroundColor: color.white },
  barItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    minHeight: 48,
    paddingVertical: 5,
    borderRadius: 14,
  },
  barPressed: { backgroundColor: color.pressed },
  barText: { color: color.accent, fontSize: 13, fontWeight: '700' },
  badge: {
    position: 'absolute',
    top: -5,
    left: 13,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: 8,
    backgroundColor: color.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: color.onAccent, fontSize: 10, fontWeight: '800' },
}));
