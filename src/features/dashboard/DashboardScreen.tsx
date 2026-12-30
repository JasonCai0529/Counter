import { useQueryClient } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../../shared/components/Text';
import { ScrollView } from 'react-native-gesture-handler';

import type { DashboardReadModel } from '../../data/queries/readModels';
import { calendarLeaf, dayHeading, PERIOD_THIS, weekdayLong } from '../../domain/period/format';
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
  Section,
  TextButton,
} from '../../shared/components';
import { amountOfTarget, entryParts, entryText } from '../../shared/formatting/measure';
import { formatClock } from '../../shared/formatting/time';
import { userMessageOf } from '../../shared/errors/AppError';
import { useToday } from '../../shared/hooks/useToday';
import { createStyles, SCREEN_PADDING, space, useTheme } from '../../shared/theme';
import { CounterTile } from './CounterTile';
import { EmptyDashboard } from './EmptyDashboard';
import { ReorderList } from './ReorderList';
import { TodayTasksCard } from './TodayTasksCard';
import { summarySentence } from './summary';

export { summarySentence } from './summary';

/** The gauges sweep in once per launch, as the intro fades; not on every return. */
let sweptThisLaunch = false;

export function DashboardScreen() {
  const styles = useStyles();
  const { type, progress } = useTheme();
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
        {data && data.counters.length > 1 ? (
          <TextButton
            label={reordering ? 'Done' : 'Edit order'}
            testID="reorder-toggle"
            onPress={reordering ? () => void finishReorder() : startReorder}
          />
        ) : null}
        {!reordering ? (
          <IconButton
            icon="plus"
            onPress={() => router.push('/counter/new')}
            accessibilityLabel="Create a Counter"
            testID="create-counter"
          />
        ) : null}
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

  const tasksCard =
    !reordering && tasks.data ? (
      <View style={styles.pad}>
        <TodayTasksCard day={tasks.data} onPress={() => router.push('/tasks')} />
      </View>
    ) : null;

  const empty = data.counters.length === 0;
  const byId = new Map(data.counters.map((c) => [c.counter.id, c]));
  const ordered = reordering
    ? order.map((id) => byId.get(id)).filter((c): c is NonNullable<typeof c> => !!c)
    : data.counters;

  return (
    <SafeArea style={styles.screen} edges={['top']}>
      <ScrollView ref={scrollRef} contentContainerStyle={styles.scroll} scrollEnabled={!dragging}>
        {header}

        {empty ? (
          <EmptyDashboard tasks={tasks.data} pastCount={data.pastCount} />
        ) : (
          <>
            {reordering ? (
              <Text style={styles.reorderHint}>
                Drag Counters into the order that matters to you.
              </Text>
            ) : null}

            {reordering ? (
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
            ) : (
              <View style={styles.grid}>
                {ordered.slice(0, 1).map((c) => (
                  <CounterTile
                    key={c.counter.id}
                    item={c}
                    hero
                    sweep={sweep}
                    onPress={() => router.push(`/counter/${c.counter.id}`)}
                    onLongPress={data.counters.length > 1 ? startReorder : undefined}
                  />
                ))}
                {chunk(ordered.slice(1), 2).map((pair, i) => (
                  <View key={i} style={styles.gridRow}>
                    {pair.map((c) => (
                      <CounterTile
                        key={c.counter.id}
                        item={c}
                        sweep={sweep}
                        onPress={() => router.push(`/counter/${c.counter.id}`)}
                        onLongPress={data.counters.length > 1 ? startReorder : undefined}
                      />
                    ))}
                    {pair.length === 1 ? <View style={styles.gridSpacer} /> : null}
                  </View>
                ))}
              </View>
            )}

            {tasksCard}

            {!reordering && data.recentActivity.length > 0 ? (
              <Section title="Recent activity" style={styles.pad}>
                <View>
                  {data.recentActivity.map((a) => {
                    const owner = byId.get(a.counterId);
                    const dot =
                      owner?.fraction == null
                        ? progress.targetless
                        : progress.at(Math.min(1, owner.fraction));
                    return (
                      <Pressable
                        key={a.entryId}
                        onPress={() => router.push(`/counter/${a.counterId}`)}
                        accessibilityRole="button"
                        accessibilityLabel={`${a.title}, ${entryText(a, a.value)}, ${activityWhen(a.loggedAt, a.localDate, data.today)}`}
                        style={({ pressed }) => [
                          styles.activity,
                          pressed && styles.activityPressed,
                        ]}
                      >
                        <Text
                          style={styles.activityTime}
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.8}
                        >
                          {activityWhen(a.loggedAt, a.localDate, data.today)}
                        </Text>
                        <View style={[styles.activityDot, { backgroundColor: dot }]} />
                        <Text style={styles.activityTitle} numberOfLines={1}>
                          {a.title}
                        </Text>
                        <ActivityAmount parts={entryParts(a, a.value)} />
                      </Pressable>
                    );
                  })}
                </View>
              </Section>
            ) : null}
          </>
        )}

        {!empty && !reordering ? (
          <View style={styles.pad}>
            <View style={styles.bar}>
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
      </ScrollView>
    </SafeArea>
  );
}

/** "3 of 5 sessions, today": where each Counter stands, so rows are easy to tell apart. */
function reorderDetail({ counter, currentTotal }: DashboardReadModel['counters'][number]): string {
  const running = counter.timerStartedAt != null ? ', timer running' : '';
  return `${amountOfTarget(counter, currentTotal)}, ${PERIOD_THIS[counter.period].toLowerCase()}${running}`;
}

/** "+33" in full weight, then the unit set apart in a lighter one. */
function ActivityAmount({ parts }: { parts: { amount: string; unit: string } }) {
  const styles = useStyles();
  return (
    <View style={styles.activityAmount}>
      <Text style={styles.activityValue} numberOfLines={1}>
        {parts.amount}
      </Text>
      {parts.unit ? (
        <Text style={styles.activityUnit} numberOfLines={1}>
          {parts.unit}
        </Text>
      ) : null}
    </View>
  );
}

function activityWhen(loggedAt: number, localDate: string, today: string): string {
  return localDate === today ? formatClock(loggedAt) : dayHeading(localDate, today);
}

function chunk<T>(list: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += n) out.push(list.slice(i, i + n));
  return out;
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
  scroll: { paddingBottom: space.x4, gap: space.xl },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: space.sm,
  },
  titleCol: { flex: 1, minWidth: 0, gap: 0 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.xxs },
  date: { ...type.secondary },
  reorderHint: { ...type.secondary, paddingHorizontal: SCREEN_PADDING, marginTop: -space.xs },
  pad: { paddingHorizontal: SCREEN_PADDING },
  grid: { paddingHorizontal: SCREEN_PADDING, gap: space.sm },
  gridRow: { flexDirection: 'row', gap: space.sm },
  // Holds the empty half of a lone last tile. A tile's flex basis can't be
  // smaller than its padding, so the spacer carries the same padding or the
  // lone tile would come out wider than the column above it.
  gridSpacer: { flex: 1, paddingHorizontal: space.md },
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
  activity: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    gap: space.sm,
    borderRadius: 10,
  },
  activityPressed: { backgroundColor: color.pressed },
  // A fixed column: "9:41 PM", "10:05 PM" and "Yesterday" differ in width,
  // which would shift the rest of the row from line to line.
  activityTime: {
    ...type.caption,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
    width: 72,
  },
  activityDot: { width: 8, height: 8, borderRadius: 4 },
  activityTitle: { ...type.bodyStrong, fontSize: 15, flex: 1 },
  activityAmount: { flexDirection: 'row', alignItems: 'baseline', gap: 5, flexShrink: 0 },
  activityValue: {
    fontSize: 15,
    fontWeight: '700',
    color: color.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  activityUnit: { flexShrink: 1, fontSize: 14, fontWeight: '500', color: color.textSecondary },
}));
