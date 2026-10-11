import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { CounterReadModel } from '../../data/queries/readModels';
import { mediumDate, PERIOD_THIS, periodNoun, windowRange } from '../../domain/period/format';
import { useStatistics } from '../../services/queries';
import {
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
  Section,
  StatTile,
} from '../../shared/components';
import { userMessageOf } from '../../shared/errors/AppError';
import { formatPercent, formatValue, plural } from '../../shared/formatting/numbers';
import { color, SCREEN_PADDING, space, type } from '../../shared/theme';
import { PeriodBarChart } from './PeriodBarChart';

/** Statistics answers "what has all of this become?" (docs/03). */
export function StatisticsScreen({ detail }: { detail: CounterReadModel }) {
  const { counter } = detail;
  const q = useStatistics(counter);
  const { width } = useWindowDimensions();
  const unit = counter.unit;
  if (q.isPending) return <LoadingState label="Loading statistics" />;
  if (q.isError)
    return (
      <Screen>
        <ErrorState body={userMessageOf(q.error)} onRetry={() => q.refetch()} />
      </Screen>
    );
  const s = q.data;

  if (s.entryCount === 0) {
    return (
      <Screen>
        <EmptyState
          title="No statistics yet."
          body={`Once you record progress for ${counter.title}, totals, active days and comparisons appear here.`}
        />
      </Screen>
    );
  }

  const repeating = counter.period !== 'lifetime';
  const noun = periodNoun(counter.period);
  const chartWidth = width - SCREEN_PADDING * 2 - space.lg * 2;

  return (
    <Screen>
      <View
        style={styles.hero}
        accessible
        accessibilityLabel={`Lifetime total ${formatValue(s.lifetimeTotal)} ${unit}. ${plural(s.entryCount, 'entry', 'entries')} since ${mediumDate(s.trackingSince)}.`}
      >
        <Text style={styles.heroLabel}>All-time total</Text>
        <Text style={styles.heroValue}>
          {formatValue(s.lifetimeTotal)}
          {unit ? <Text style={styles.heroUnit}> {unit}</Text> : null}
        </Text>
        <Text style={styles.heroSub}>
          {plural(s.entryCount, 'entry', 'entries')} since {mediumDate(s.trackingSince)},{' '}
          {plural(s.trackingDays, 'day')} of tracking.
        </Text>
      </View>

      <Section title="Current progress">
        <View style={styles.tiles}>
          <StatTile
            label={PERIOD_THIS[counter.period]}
            value={
              counter.target != null
                ? `${formatValue(s.currentTotal)} / ${formatValue(counter.target)}`
                : formatValue(s.currentTotal)
            }
            unit={unit || undefined}
            caption={repeating ? windowRange(s.currentWindow) : undefined}
          />
          <StatTile
            label="Active days, last 30"
            value={String(s.activeDaysLast30)}
            caption={`${plural(s.activeDays, 'active day')} in total`}
          />
        </View>
      </Section>

      <Section title={repeating ? `Progress by ${noun}` : 'Progress over time'}>
        <Card>
          <PeriodBarChart
            bars={s.chart.bars}
            target={s.chart.target}
            width={chartWidth}
            unit={unit}
            caption={s.chart.caption}
          />
        </Card>
      </Section>

      {repeating ? (
        <Section
          title="Comparison"
          footer={
            s.completedPeriods === 0
              ? `Averages appear once your first ${noun} is complete.`
              : `Based on ${plural(s.completedPeriods, `completed ${noun}`)}. The current ${noun} isn’t counted until it ends.`
          }
        >
          <View style={styles.tiles}>
            <StatTile
              label={`Average per ${noun}`}
              value={
                s.averagePerCompletedPeriod != null ? formatValue(s.averagePerCompletedPeriod) : '—'
              }
              unit={unit || undefined}
            />
            <StatTile
              label={`Best ${noun}`}
              value={s.bestPeriod ? formatValue(s.bestPeriod.total) : '—'}
              unit={unit || undefined}
              caption={s.bestPeriod ? windowRange(s.bestPeriod.window) : undefined}
            />
          </View>
        </Section>
      ) : null}

      {repeating && counter.target != null && s.targetHits != null ? (
        <Section
          title="Target"
          footer="Periods still in progress only count once their target is reached — an unfinished period is never a miss."
        >
          <View style={styles.tiles}>
            <StatTile
              label="Targets reached"
              value={String(s.targetHits)}
              caption={`of ${plural(s.targetEvaluatedPeriods ?? 0, noun)}`}
            />
            <StatTile
              label="Hit rate"
              value={s.targetHitRate != null ? formatPercent(s.targetHitRate) : '—'}
            />
          </View>
        </Section>
      ) : null}

      {!repeating && counter.target != null ? (
        <Section title="Target">
          <View style={styles.tiles}>
            <StatTile
              label="Toward target"
              value={formatPercent(Math.min(1, s.lifetimeTotal / counter.target))}
              caption={
                s.lifetimeTotal >= counter.target
                  ? 'Reached'
                  : `${formatValue(counter.target - s.lifetimeTotal)} to go`
              }
            />
          </View>
        </Section>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { gap: 2, paddingTop: space.xs },
  heroLabel: { ...type.secondary },
  heroValue: {
    fontSize: 52,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    color: color.textPrimary,
  },
  heroUnit: { fontSize: 22, fontWeight: '700', color: color.textSecondary },
  heroSub: { ...type.secondary, fontSize: 15 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
