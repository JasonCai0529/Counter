import { useQueryClient } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { FlatList } from 'react-native';

import { useDb } from '../../services/DatabaseProvider';
import { useDashboard, useRecentActivity } from '../../services/queries';
import { refreshAfterWrites } from '../../services/useCounterServices';
import { EmptyState, ErrorState, LoadingState, SafeArea, Screen } from '../../shared/components';
import { userMessageOf } from '../../shared/errors/AppError';
import { useToday } from '../../shared/hooks/useToday';
import { createStyles, SCREEN_PADDING, space, useTheme } from '../../shared/theme';
import { ActivityDay, ActivityEntry, ActivityFooter, activityRows } from './ActivityRows';

/**
 * Every entry of the active Counters, newest first (D-059). Pages load as
 * the list is scrolled, only the rows near the screen are drawn, and what
 * was loaded is let go when the screen closes.
 */
export function ActivityScreen() {
  const styles = useStyles();
  const { progress } = useTheme();
  const db = useDb();
  const qc = useQueryClient();
  const today = useToday();
  const q = useRecentActivity();
  const counters = useDashboard().data?.counters;
  const pages = q.data?.pages;
  const rows = useMemo(() => activityRows((pages ?? []).flatMap((p) => p.items)), [pages]);
  const fractions = useMemo(
    () => new Map((counters ?? []).map((c) => [c.counter.id, c.fraction])),
    [counters],
  );

  // Back from a Counter: re-read once its pending writes land.
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      void refreshAfterWrites(db, qc);
    }, [db, qc]),
  );

  // The list asks for more once per length. If it asks while the loaded pages
  // are being re-read, remember it, or scrolling would stop at that point.
  const wantsMore = useRef(false);
  const { fetchNextPage, hasNextPage, isFetching, isError } = q;
  const loadMore = () => {
    if (isFetching) wantsMore.current = true;
    // After a failure only "Try again" asks for more.
    else if (hasNextPage && !isError) void fetchNextPage();
  };
  useEffect(() => {
    if (isFetching || !wantsMore.current) return;
    wantsMore.current = false;
    if (hasNextPage && !isError) void fetchNextPage();
  }, [isFetching, hasNextPage, isError, fetchNextPage]);

  if (q.isPending) return <LoadingState label="Loading activity" />;
  if (!pages)
    return (
      <Screen>
        <ErrorState body={userMessageOf(q.error)} onRetry={() => q.refetch()} />
      </Screen>
    );

  return (
    <SafeArea style={styles.screen} edges={[]}>
      <FlatList
        testID="activity-list"
        data={rows}
        keyExtractor={(r) => r.key}
        contentContainerStyle={styles.content}
        contentInsetAdjustmentBehavior="automatic"
        onEndReachedThreshold={0.8}
        onEndReached={loadMore}
        ListEmptyComponent={<EmptyState title="No activity yet." />}
        ListFooterComponent={
          <ActivityFooter
            loading={q.isFetchingNextPage}
            failed={isError}
            onRetry={() => void (q.isFetchNextPageError ? fetchNextPage() : q.refetch())}
          />
        }
        renderItem={({ item: row }) => {
          if (row.kind === 'day') return <ActivityDay date={row.date} today={today} />;
          const fraction = fractions.get(row.item.counterId);
          return (
            <ActivityEntry
              item={row.item}
              today={today}
              dot={fraction == null ? progress.targetless : progress.at(Math.min(1, fraction))}
              onPress={() => router.push(`/counter/${row.item.counterId}`)}
            />
          );
        }}
      />
    </SafeArea>
  );
}

const useStyles = createStyles(({ color }) => ({
  screen: { flex: 1, backgroundColor: color.background },
  content: { paddingHorizontal: SCREEN_PADDING, paddingBottom: space.xl },
}));
