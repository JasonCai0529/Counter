import { type ReactElement, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, SectionList, StyleSheet, View } from 'react-native';
import { Text } from '../../shared/components/Text';

import type { Counter } from '../../domain/counter/types';
import { calendarLeaf, dayHeading, dayPhrase } from '../../domain/period/format';
import { dateInWindow, type PeriodWindow } from '../../domain/period/periods';
import type { ProgressEntry } from '../../domain/progress/types';
import { haptics } from '../../platform/haptics/haptics';
import { useEntries } from '../../services/queries';
import { useCounterServices } from '../../services/useCounterServices';
import {
  CalendarLeaf,
  confirm,
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../shared/components';
import { userMessageOf } from '../../shared/errors/AppError';
import { entryParts, entryText } from '../../shared/formatting/measure';
import { formatClock } from '../../shared/formatting/time';
import { useToday } from '../../shared/hooks/useToday';
import { createStyles, radius, SCREEN_PADDING, space, useTheme } from '../../shared/theme';
import { Toast, type ToastHandle } from '../counter/UndoBar';
import { type EntryChanges, EntrySheet } from './EntrySheet';

/**
 * Every progress event stays individually representable (docs/02). Entries
 * are grouped by their recorded calendar day and paged by keyset cursor;
 * tapping one opens it for correction: amount, note, day, or deletion.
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
  const styles = useStyles();
  const { color } = useTheme();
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

  const toastRef = useRef<ToastHandle>(null);
  const [editing, setEditing] = useState<{ entry: ProgressEntry; session: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const open = (entry: ProgressEntry) => {
    haptics.selection();
    setError(null);
    setEditing((p) => ({ entry, session: (p?.session ?? 0) + 1 }));
  };

  const save = async (entry: ProgressEntry, changes: EntryChanges) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const out = await services.updateEntry({ entryId: entry.id, ...changes });
      haptics.selection();
      setEditing(null);
      // A row that leaves this list says where it went.
      if (out.to !== out.from && window && !dateInWindow(window, out.to)) {
        toastRef.current?.show(`Moved to ${dayHeading(out.to, today)}`);
      }
    } catch (err) {
      setError(userMessageOf(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (e: ProgressEntry) => {
    haptics.destructiveConfirmation();
    const ok = await confirm({
      title: 'Delete this entry?',
      message: `${entryText(counter, e.value)}, logged ${dayPhrase(e.localDate, today)} at ${formatClock(e.loggedAt)}${e.note ? ` (“${e.note}”)` : ''}, will be removed from your history and ${counter.goal === 'single' ? 'best attempts' : 'totals'}.`,
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    try {
      await services.deleteEntry(e.id);
      setEditing(null);
    } catch (err) {
      setError(userMessageOf(err));
    }
  };

  const sheet = editing ? (
    <EntrySheet
      key={editing.session}
      counter={counter}
      entry={editing.entry}
      today={today}
      busy={busy}
      error={error}
      onCancel={() => setEditing(null)}
      onSave={(changes) => void save(editing.entry, changes)}
      onDelete={() => void remove(editing.entry)}
    />
  ) : null;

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
    <View style={styles.fill}>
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
        renderSectionHeader={({ section }) => {
          const leaf = calendarLeaf(section.date, today);
          return (
            <View
              style={styles.sectionHeader}
              accessible
              accessibilityRole="header"
              accessibilityLabel={leaf.spoken}
            >
              <CalendarLeaf band={leaf.month} body={leaf.day} size="xs" muted={false} />
              <Text style={styles.sectionTitle}>{leaf.title}</Text>
            </View>
          );
        }}
        renderItem={({ item, index, section }) => {
          const first = index === 0;
          const last = index === section.data.length - 1;
          return (
            <Pressable
              onPress={() => open(item)}
              accessibilityRole="button"
              accessibilityLabel={`${entryText(counter, item.value)} at ${formatClock(item.loggedAt)}${item.note ? `, note: ${item.note}` : ''}`}
              accessibilityHint="Double tap to change or delete this entry"
              style={({ pressed }) => [
                styles.row,
                first && styles.rowFirst,
                last && styles.rowLast,
                !last && styles.rowDivider,
                pressed && { backgroundColor: color.field },
              ]}
            >
              <View style={styles.rowMain}>
                {counter.mode === 'tap' && counter.measure !== 'check' ? (
                  <Text style={styles.value}>+1</Text>
                ) : (
                  <AmountText parts={entryParts(counter, item.value)} />
                )}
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
      {sheet}
      <Toast ref={toastRef} topInset={0} />
    </View>
  );
}

/** "+5" in full weight, the unit set apart in a lighter one. */
function AmountText({ parts }: { parts: { amount: string; unit: string } }) {
  const styles = useStyles();
  return (
    <Text style={styles.value}>
      {parts.amount}
      {parts.unit ? <Text style={styles.unit}>{`\u2009 ${parts.unit}`}</Text> : null}
    </Text>
  );
}

const useStyles = createStyles(({ color, type }) => ({
  fill: { flex: 1 },
  content: { paddingBottom: space.x4 },
  pad: { paddingHorizontal: SCREEN_PADDING },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: SCREEN_PADDING + 4,
    paddingTop: space.lg,
    paddingBottom: space.xs,
  },
  sectionTitle: { ...type.caption, color: color.textPrimary, fontSize: 15 },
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
  unit: { fontSize: 15, fontWeight: '500', color: color.textSecondary },
  note: { ...type.secondary, fontSize: 15 },
  time: { ...type.caption, fontWeight: '500', fontVariant: ['tabular-nums'] },
  more: { paddingVertical: space.lg },
  footer: { height: space.lg },
}));
