import { type ReactElement, useMemo } from 'react';
import { ActivityIndicator, Pressable, SectionList, StyleSheet, Text, View } from 'react-native';

import type { Counter } from '../../domain/counter/types';
import { dayHeading } from '../../domain/period/format';
import type { PeriodWindow } from '../../domain/period/periods';
import type { ProgressEntry } from '../../domain/progress/types';
import { haptics } from '../../platform/haptics/haptics';
import { useEntries } from '../../services/queries';
import { useCounterServices } from '../../services/useCounterServices';
import { confirm, EmptyState, ErrorState, LoadingState, notify } from '../../shared/components';
import { userMessageOf } from '../../shared/errors/AppError';
import { formatEntryValue } from '../../shared/formatting/numbers';
import { formatClock } from '../../shared/formatting/time';
import { useToday } from '../../shared/hooks/useToday';
import { color, radius, SCREEN_PADDING, space, type } from '../../shared/theme';

/**
 * Every progress event stays individually representable (docs/02). Entries
 * are grouped by their recorded calendar day and paged by keyset cursor;
 * tapping one offers deletion — the historical correction path.
 */
export function EntriesList({
  counter,
  window,
  header,
  emptyTitle,
}: {
  counter: Counter;
  window: PeriodWindow | null;
  header?: ReactElement;
  emptyTitle: string;
}) {
  const q = useEntries(counter.id, window);
  const services = useCounterServices();
  const today = useToday();

  const sections = useMemo(() => {
    const out: { title: string; date: string; data: ProgressEntry[] }[] = [];
    for (const page of q.data?.pages ?? []) {
      for (const e of page.entries) {
        const last = out[out.length - 1];
        if (last && last.date === e.localDate) last.data.push(e);
        else out.push({ title: dayHeading(e.localDate, today), date: e.localDate, data: [e] });
      }
    }
    return out;
  }, [q.data, today]);

  const remove = async (e: ProgressEntry) => {
    haptics.destructiveConfirmation();
    const ok = await confirm({
      title: 'Delete this entry?',
      message: `${formatEntryValue(e.value, counter.unit, counter.goal)} on ${dayHeading(e.localDate, today)} at ${formatClock(e.loggedAt)}${e.note ? ` (“${e.note}”)` : ''} will be removed from your history and ${counter.goal === 'single' ? 'best attempts' : 'totals'}.`,
      confirmLabel: 'Delete entry',
      destructive: true,
    });
    if (!ok) return;
    try {
      await services.deleteEntry(e.id);
    } catch (err) {
      notify('Couldn’t delete', userMessageOf(err));
    }
  };

  if (q.isPending)
    return (
      <>
        {header}
        <LoadingState label="Loading entries" />
      </>
    );
  if (q.isError)
    return (
      <>
        {header}
        <View style={styles.pad}>
          <ErrorState body={userMessageOf(q.error)} onRetry={() => q.refetch()} />
        </View>
      </>
    );

  return (
    <SectionList
      sections={sections}
      keyExtractor={(e) => e.id}
      ListHeaderComponent={header}
      stickySectionHeadersEnabled={false}
      contentContainerStyle={styles.content}
      onEndReachedThreshold={0.4}
      onEndReached={() => {
        if (q.hasNextPage && !q.isFetchingNextPage) void q.fetchNextPage();
      }}
      ListEmptyComponent={
        <View style={styles.pad}>
          <EmptyState title={emptyTitle} />
        </View>
      }
      ListFooterComponent={
        q.isFetchingNextPage ? (
          <ActivityIndicator style={styles.more} color={color.textSecondary} />
        ) : (
          <View style={styles.footer} />
        )
      }
      renderSectionHeader={({ section }) => (
        <Text style={styles.sectionHeader} accessibilityRole="header">
          {section.title}
        </Text>
      )}
      renderItem={({ item, index, section }) => {
        const first = index === 0;
        const last = index === section.data.length - 1;
        return (
          <Pressable
            onPress={() => remove(item)}
            accessibilityRole="button"
            accessibilityLabel={`${formatEntryValue(item.value, counter.unit, counter.goal)} at ${formatClock(item.loggedAt)}${item.note ? `, note: ${item.note}` : ''}`}
            accessibilityHint="Double tap to delete this entry"
            style={({ pressed }) => [
              styles.row,
              first && styles.rowFirst,
              last && styles.rowLast,
              !last && styles.rowDivider,
              pressed && { backgroundColor: color.field },
            ]}
          >
            <View style={styles.rowMain}>
              <Text style={styles.value}>
                {counter.mode === 'tap'
                  ? '+1'
                  : formatEntryValue(item.value, counter.unit, counter.goal)}
              </Text>
              {item.note ? (
                <Text style={styles.note} numberOfLines={3}>
                  {item.note}
                </Text>
              ) : null}
            </View>
            <Text style={styles.time}>{formatClock(item.loggedAt)}</Text>
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: space.x4 },
  pad: { paddingHorizontal: SCREEN_PADDING },
  sectionHeader: {
    ...type.caption,
    color: color.textPrimary,
    fontSize: 15,
    paddingHorizontal: SCREEN_PADDING + 4,
    paddingTop: space.lg,
    paddingBottom: space.xs,
  },
  row: {
    marginHorizontal: SCREEN_PADDING,
    backgroundColor: color.card,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    minHeight: 50,
    paddingVertical: space.sm,
  },
  rowFirst: { borderTopLeftRadius: radius.control + 4, borderTopRightRadius: radius.control + 4 },
  rowLast: {
    borderBottomLeftRadius: radius.control + 4,
    borderBottomRightRadius: radius.control + 4,
  },
  rowDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.surface },
  rowMain: { flex: 1, gap: 2 },
  value: {
    fontSize: 17,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    color: color.textPrimary,
  },
  note: { ...type.secondary, fontSize: 15 },
  time: { ...type.caption, fontWeight: '500', fontVariant: ['tabular-nums'] },
  more: { paddingVertical: space.lg },
  footer: { height: space.lg },
});
