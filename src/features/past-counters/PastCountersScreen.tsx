import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { Text } from '../../shared/components/Text';

import type { PastCounter } from '../../data/queries/readModels';
import { mediumDate, PERIOD_LABEL, REPEAT_LABEL } from '../../domain/period/format';
import { localDateOf } from '../../domain/period/calendarDate';
import { usePastCounters } from '../../services/queries';
import { useCounterServices } from '../../services/useCounterServices';
import { EmptyState, ErrorState, LoadingState, SegmentedChoice } from '../../shared/components';
import { userMessageOf } from '../../shared/errors/AppError';
import {
  displayUnit,
  numberFormat,
  spokenAmount,
  timesDone,
} from '../../shared/formatting/measure';
import { plural } from '../../shared/formatting/numbers';
import { createStyles, radius, SCREEN_PADDING, space, useTheme } from '../../shared/theme';

type Filter = 'completed' | 'archived';

/**
 * Completed and Archived Counters stay readable and valuable — not greyed-out
 * dead objects (docs/03). Each card leads with what the pursuit added up to.
 */
export function PastCountersScreen() {
  const styles = useStyles();
  const q = usePastCounters();
  const [chosen, setFilter] = useState<Filter | null>(null);
  // Until a tab is picked, open on the one that has Counters in it.
  const all = q.data ?? [];
  const filter: Filter =
    chosen ??
    (all.some((p) => p.counter.status === 'completed') ||
    !all.some((p) => p.counter.status === 'archived')
      ? 'completed'
      : 'archived');
  const services = useCounterServices();
  const rows = (q.data ?? []).filter((p) => p.counter.status === filter);

  return (
    <View style={styles.screen}>
      <View style={styles.filter}>
        <SegmentedChoice
          options={[
            { value: 'completed', label: 'Completed' },
            { value: 'archived', label: 'Archived' },
          ]}
          value={filter}
          onChange={setFilter}
          accessibilityLabel="Show"
        />
      </View>
      {q.isPending ? (
        <LoadingState />
      ) : q.isError ? (
        <View style={styles.pad}>
          <ErrorState body={userMessageOf(q.error)} onRetry={() => q.refetch()} />
        </View>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(r) => r.counter.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <EmptyState
              title={filter === 'completed' ? 'No completed Counters.' : 'No archived Counters.'}
              body={
                filter === 'completed'
                  ? 'When you finish a pursuit, mark it complete in its settings. Its history stays here.'
                  : 'Archive a Counter to set it aside without calling it finished.'
              }
            />
          }
          renderItem={({ item }) => (
            <PastCard
              item={item}
              onOpen={() => router.push(`/counter/${item.counter.id}`)}
              onRestore={async () => {
                await services.setStatus(item.counter.id, 'active');
              }}
            />
          )}
        />
      )}
    </View>
  );
}

function PastCard({
  item,
  onOpen,
  onRestore,
}: {
  item: PastCounter;
  onOpen: () => void;
  onRestore: () => Promise<void>;
}) {
  const styles = useStyles();
  const { color, type } = useTheme();
  const { counter } = item;
  const [busy, setBusy] = useState(false);
  const endedAt = counter.completedAt ?? counter.archivedAt;
  const verb = counter.status === 'completed' ? 'Completed' : 'Archived';
  /** Done or not (D-041): how many times it was done, not a total. */
  const check = counter.measure === 'check';
  return (
    <View style={styles.card}>
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={
          check
            ? `${counter.title}. ${timesDone(item.lifetimeTotal)}. ${verb}. Open`
            : `${counter.title}. ${counter.goal === 'single' ? (counter.measure === 'time' ? 'Longest session ' : 'Best attempt ') : ''}${spokenAmount(counter, item.lifetimeTotal)}${counter.goal === 'single' ? '' : ' in total'}. ${verb}. Open`
        }
        style={({ pressed }) => [styles.cardMain, pressed && { opacity: 0.7 }]}
      >
        <Text style={type.counterTitle}>{counter.title}</Text>
        <Text style={styles.total}>
          {check ? timesDone(item.lifetimeTotal) : numberFormat(counter)(item.lifetimeTotal)}
          {displayUnit(counter) && !check ? (
            <Text style={styles.unit}> {displayUnit(counter)}</Text>
          ) : null}
        </Text>
        <Text style={styles.meta}>
          {check
            ? `${REPEAT_LABEL[counter.period].toLowerCase()}, since ${mediumDate(counter.anchorDate)}`
            : null}
          {check
            ? null
            : counter.goal === 'single'
              ? counter.measure === 'time'
                ? 'longest session, '
                : 'best attempt, '
              : ''}
          {check
            ? null
            : `${
                counter.measure === 'time'
                  ? plural(item.entryCount, 'session')
                  : plural(item.entryCount, 'entry', 'entries')
              }, ${PERIOD_LABEL[counter.period].toLowerCase()}, since ${mediumDate(counter.anchorDate)}`}
        </Text>
        {endedAt ? (
          <Text style={styles.meta}>{`${verb} ${mediumDate(localDateOf(endedAt))}`}</Text>
        ) : null}
      </Pressable>
      <Pressable
        onPress={async () => {
          setBusy(true);
          try {
            await onRestore();
          } finally {
            setBusy(false);
          }
        }}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel={`${counter.status === 'completed' ? 'Reopen' : 'Restore'} ${counter.title}`}
        style={({ pressed }) => [
          styles.restore,
          pressed && { backgroundColor: color.surface },
          busy && { opacity: 0.5 },
        ]}
      >
        <Text style={styles.restoreText}>
          {counter.status === 'completed' ? 'Reopen' : 'Restore'}
        </Text>
      </Pressable>
    </View>
  );
}

const useStyles = createStyles(({ color, type }) => ({
  screen: { flex: 1, backgroundColor: color.background },
  filter: { paddingHorizontal: SCREEN_PADDING, paddingVertical: space.sm },
  pad: { paddingHorizontal: SCREEN_PADDING },
  list: { paddingHorizontal: SCREEN_PADDING, paddingBottom: space.x4, gap: space.sm },
  card: {
    backgroundColor: color.card,
    borderRadius: radius.card,
    padding: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  cardMain: { flex: 1, gap: 2 },
  total: {
    fontSize: 30,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    color: color.textPrimary,
    marginTop: space.xxs,
  },
  unit: { fontSize: 16, fontWeight: '700', color: color.textSecondary },
  meta: { ...type.caption, fontWeight: '500' },
  restore: {
    minHeight: 40,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    backgroundColor: color.field,
    justifyContent: 'center',
  },
  restoreText: { color: color.accent, fontSize: 15, fontWeight: '700' },
}));
