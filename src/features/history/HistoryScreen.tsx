import { router, Stack } from 'expo-router';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';
import { Text } from '../../shared/components/Text';

import type { CounterReadModel } from '../../data/queries/readModels';
import { PERIOD_LABEL, periodLeaf, windowRange } from '../../domain/period/format';
import type { PeriodSummary } from '../../domain/statistics/periodSummaries';
import { usePeriodHistory } from '../../services/queries';
import { usePastEntryWithUndo } from '../counter/amount/usePastEntry';
import { AddEarlierButton } from './AddEarlierButton';
import { CalendarLeaf, ErrorState, LoadingState } from '../../shared/components';
import { userMessageOf } from '../../shared/errors/AppError';
import { displayUnit, numberFormat } from '../../shared/formatting/measure';
import { useToday } from '../../shared/hooks/useToday';
import { createStyles, radius, SCREEN_PADDING, space, useTheme } from '../../shared/theme';
import { EntriesList } from './EntriesList';

function Intro({ text }: { text: string }) {
  const styles = useStyles();
  return <Text style={styles.intro}>{text}</Text>;
}

/** History answers "what actually happened?" (docs/03). */
export function HistoryScreen({ detail }: { detail: CounterReadModel }) {
  const { counter } = detail;
  if (counter.period === 'lifetime') {
    return (
      <>
        <Stack.Screen options={{ title: 'History' }} />
        <EntriesList
          counter={counter}
          window={null}
          emptyTitle="Nothing recorded yet."
          header={
            <Intro
              text={`Every entry for ${counter.title}, newest first. Tap an entry to change or delete it.`}
            />
          }
        />
      </>
    );
  }
  return <PeriodHistory detail={detail} />;
}

function PeriodHistory({ detail }: { detail: CounterReadModel }) {
  const styles = useStyles();
  const { color } = useTheme();
  const { counter } = detail;
  const q = usePeriodHistory(counter);
  const rows = q.data?.pages.flatMap((p) => p.periods) ?? [];
  const best = Math.max(1, ...rows.map((r) => r.total));
  const denom = counter.target ?? best;
  const past = usePastEntryWithUndo(counter, space.xs);
  const today = useToday();

  if (q.isPending) return <LoadingState label="Loading history" />;
  if (q.isError)
    return (
      <View style={styles.pad}>
        <ErrorState body={userMessageOf(q.error)} onRetry={() => q.refetch()} />
      </View>
    );

  return (
    <View style={styles.screen}>
      <FlatList
        data={rows}
        keyExtractor={(r) => r.key}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.head}>
            <Intro
              text={`${PERIOD_LABEL[counter.period]} periods for ${counter.title}.${counter.goal === 'single' ? ' Each shows its best attempt in one go.' : ''} Tap one to see its entries.`}
            />
            {past.canLog ? (
              <AddEarlierButton label="Add for an earlier day" onPress={() => past.open()} />
            ) : null}
          </View>
        }
        onEndReachedThreshold={0.5}
        onEndReached={() => {
          if (q.hasNextPage && !q.isFetchingNextPage) void q.fetchNextPage();
        }}
        ListFooterComponent={
          q.isFetchingNextPage ? (
            <ActivityIndicator style={styles.more} color={color.textSecondary} />
          ) : null
        }
        renderItem={({ item }) => (
          <PeriodRow
            row={item}
            target={counter.target}
            unit={displayUnit(counter)}
            fmt={numberFormat(counter)}
            denom={denom}
            oneGo={counter.goal === 'single'}
            check={counter.measure === 'check'}
            today={today}
            onPress={() => router.push(`/counter/${counter.id}/period/${item.key}`)}
          />
        )}
      />
      {past.overlay}
    </View>
  );
}

function PeriodRow({
  row,
  target,
  unit,
  fmt,
  denom,
  oneGo,
  check,
  today,
  onPress,
}: {
  row: PeriodSummary;
  target: number | null;
  unit: string;
  fmt: (n: number) => string;
  denom: number;
  oneGo: boolean;
  /** Done or not (D-041). */
  check: boolean;
  today: string;
  onPress: () => void;
}) {
  const styles = useStyles();
  const { color, progress: ramps } = useTheme();
  // In one go: the bar is full only when one attempt reached the target.
  const fill = oneGo ? (row.hit ? 1 : 0) : Math.min(1, row.total / denom);
  const amount = check
    ? row.hit
      ? 'Done'
      : row.isCurrent
        ? 'Not yet'
        : 'Not done'
    : `${oneGo && row.total > 0 ? 'best ' : ''}${
        target != null ? `${fmt(row.total)} / ${fmt(target)}` : fmt(row.total)
      }`;
  const range = windowRange(row.window);
  const leaf = periodLeaf(row.window, today);
  const status = check ? null : row.hit ? 'Target reached' : row.isCurrent ? 'In progress' : null;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${leaf?.spoken ?? range}${row.isCurrent ? ', current period' : ''}: ${amount}${unit ? ` ${unit}` : ''}${row.hit && !check ? ', target reached' : ''}`}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: color.field }]}
    >
      {leaf ? (
        <CalendarLeaf
          band={leaf.band}
          body={leaf.body}
          fraction={target != null ? fill : 0}
          done={!!row.hit}
          torn={!row.isCurrent}
          muted={row.total === 0 && !row.isCurrent}
        />
      ) : null}
      <View style={styles.rowBody}>
        <View style={styles.rowTop}>
          <Text style={styles.when} numberOfLines={1}>
            {leaf?.title ?? range}
          </Text>
          <Text style={[styles.amount, row.total === 0 && styles.zero]}>
            {amount}
            {unit ? <Text style={styles.unit}> {unit}</Text> : null}
          </Text>
        </View>
        <View style={styles.track}>
          {fill > 0 ? (
            <View
              style={[
                styles.fill,
                {
                  width: `${Math.max(fill * 100, 3)}%`,
                  backgroundColor: target != null ? ramps.at(fill) : ramps.targetless,
                },
              ]}
            />
          ) : null}
        </View>
        {status ? <Text style={[styles.status, row.hit && styles.statusHit]}>{status}</Text> : null}
      </View>
    </Pressable>
  );
}

const useStyles = createStyles(({ color, type }) => ({
  screen: { flex: 1 },
  head: { gap: space.xs, paddingBottom: space.sm },
  content: { paddingHorizontal: SCREEN_PADDING, paddingBottom: space.x4, gap: space.xs },
  pad: { paddingHorizontal: SCREEN_PADDING },
  intro: {
    ...type.secondary,
    fontSize: 15,
    paddingHorizontal: SCREEN_PADDING + 4,
    paddingTop: space.sm,
    paddingBottom: space.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: color.card,
    borderRadius: radius.control + 4,
    padding: space.md,
    gap: space.sm,
  },
  rowBody: { flex: 1, gap: space.xs },
  rowTop: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  when: { flex: 1, fontSize: 16, fontWeight: '600', color: color.textPrimary },
  amount: {
    fontSize: 16,
    fontWeight: '700',
    color: color.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  zero: { color: color.textSecondary, fontWeight: '600' },
  unit: { color: color.textSecondary, fontWeight: '600', fontSize: 14 },
  track: { height: 6, borderRadius: 3, backgroundColor: color.surface, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
  status: { ...type.caption, fontWeight: '600' },
  statusHit: { color: color.statusHit },
  more: { paddingVertical: space.lg },
}));
