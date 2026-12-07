import { Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../shared/components/Text';

import type { CounterReadModel } from '../../data/queries/readModels';
import { dayHeading, windowRange } from '../../domain/period/format';
import { lastDateOf, windowFromKey } from '../../domain/period/periods';
import { useWindowTotal } from '../../services/queries';
import { useToday } from '../../shared/hooks/useToday';
import { usePastEntryWithUndo } from '../counter/amount/usePastEntry';
import { AddEarlierButton } from './AddEarlierButton';
import { EmptyState, Screen } from '../../shared/components';
import { displayUnit, doneText, numberFormat, spokenAmount } from '../../shared/formatting/measure';
import { plural } from '../../shared/formatting/numbers';
import { color, SCREEN_PADDING, space, type } from '../../shared/theme';
import { EntriesList } from './EntriesList';

export function PeriodDetailScreen({
  detail,
  periodKey,
}: {
  detail: CounterReadModel;
  periodKey: string;
}) {
  const { counter } = detail;
  const window = windowFromKey(counter.period, counter.anchorDate, periodKey);
  const oneGo = counter.goal === 'single';
  const total = useWindowTotal(counter.id, window, counter.goal);
  const today = useToday();
  const past = usePastEntryWithUndo(counter, space.xs);
  if (!window) {
    return (
      <Screen>
        <EmptyState
          title="That period doesn’t exist."
          body="The Counter’s period may have changed since this link was opened."
        />
      </Screen>
    );
  }
  const t = total.data?.total ?? 0;
  const reached = counter.target != null && t >= counter.target;
  const fmt = numberFormat(counter);
  const unit = displayUnit(counter);
  const timed = counter.measure === 'time';
  const check = counter.measure === 'check';
  const summary = check
    ? doneText(t)
    : `${oneGo ? (timed ? 'Longest session ' : 'Best attempt ') : ''}${timed ? spokenAmount(counter, t) : fmt(t)}${counter.target != null ? ` of ${timed ? spokenAmount(counter, counter.target) : fmt(counter.target)}` : ''}`;
  // Spoken: "85 of 120 min, 2 entries"; the unit stays with its number.
  const spoken = [
    `${summary}${unit ? ` ${unit}` : ''}`,
    total.data ? plural(total.data.entryCount, 'entry', 'entries') : null,
    reached && !check ? 'target reached' : null,
  ]
    .filter(Boolean)
    .join(', ');
  const meta = check
    ? reached
      ? 'Completed'
      : 'Not completed'
    : [
        oneGo
          ? unit
            ? `${unit}, best attempt`
            : timed
              ? 'longest session'
              : 'best attempt'
          : unit || null,
        total.data ? plural(total.data.entryCount, 'entry', 'entries') : null,
        reached ? 'target reached' : null,
      ]
        .filter(Boolean)
        .join(', ');
  // Only a period that has ended can be added to here; the current one has the Add button.
  const lastDay = lastDateOf(window);
  const addable =
    (!check || !reached) && past.range != null && lastDay != null && lastDay <= past.range.last;
  const addLabel = check
    ? 'Mark as done'
    : counter.period === 'daily'
      ? `Add to ${dayHeading(window.start, today)}`
      : `Add to this ${counter.period === 'weekly' ? 'week' : 'month'}`;
  return (
    <View style={styles.fill}>
      <Stack.Screen options={{ title: windowRange(window) }} />
      <EntriesList
        counter={counter}
        window={window}
        emptyTitle="Nothing was recorded in this period."
        header={
          <View style={styles.header}>
            {/* The figures read as one sentence; the hint and the button stay reachable. */}
            <View accessible accessibilityLabel={spoken}>
              <Text style={styles.total}>
                {!total.data ? ' ' : check ? (reached ? 'Done' : 'Not done') : fmt(t)}
                {counter.target != null && !check ? (
                  <Text style={styles.of}> / {fmt(counter.target)}</Text>
                ) : null}
              </Text>
              <Text style={styles.meta}>{meta}</Text>
            </View>
            <Text style={styles.hint}>Tap an entry to change or delete it.</Text>
            {addable ? (
              <View style={styles.add}>
                <AddEarlierButton label={addLabel} onPress={() => past.open(lastDay)} />
              </View>
            ) : null}
          </View>
        }
      />
      {past.overlay}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  add: { marginTop: space.sm },
  header: { paddingHorizontal: SCREEN_PADDING + 4, paddingTop: space.sm, gap: 2 },
  total: {
    fontSize: 44,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    color: color.textPrimary,
  },
  of: { fontSize: 24, color: color.textSecondary, fontWeight: '700' },
  meta: { ...type.secondary },
  hint: { ...type.caption, fontWeight: '500', marginTop: space.xs },
});
