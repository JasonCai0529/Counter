import { Stack } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import type { CounterReadModel } from '../../data/queries/readModels';
import { windowRange } from '../../domain/period/format';
import { windowFromKey } from '../../domain/period/periods';
import { useWindowTotal } from '../../services/queries';
import { EmptyState, Screen } from '../../shared/components';
import { formatValue, plural } from '../../shared/formatting/numbers';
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
  return (
    <>
      <Stack.Screen options={{ title: windowRange(window) }} />
      <EntriesList
        counter={counter}
        window={window}
        emptyTitle="Nothing was recorded in this period."
        header={
          <View
            style={styles.header}
            accessible
            accessibilityLabel={`${oneGo ? 'Best attempt ' : ''}${formatValue(t)}${counter.target != null ? ` of ${formatValue(counter.target)}` : ''} ${counter.unit}`}
          >
            <Text style={styles.total}>
              {total.data ? formatValue(t) : ' '}
              {counter.target != null ? (
                <Text style={styles.of}> / {formatValue(counter.target)}</Text>
              ) : null}
            </Text>
            <Text style={styles.meta}>
              {[
                oneGo
                  ? counter.unit
                    ? `${counter.unit}, best attempt`
                    : 'best attempt'
                  : counter.unit || null,
                total.data ? plural(total.data.entryCount, 'entry', 'entries') : null,
                reached ? 'target reached' : null,
              ]
                .filter(Boolean)
                .join(', ')}
            </Text>
            <Text style={styles.hint}>Tap an entry to delete it.</Text>
          </View>
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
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
