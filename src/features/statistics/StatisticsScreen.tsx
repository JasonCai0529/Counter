import { useWindowDimensions, View } from 'react-native';
import { Text } from '../../shared/components/Text';

import type { CounterReadModel } from '../../data/queries/readModels';
import { mediumDate, PERIOD_THIS, periodNoun, windowRange } from '../../domain/period/format';
import { progressFraction } from '../../domain/progress/rules';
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
import { displayUnit, doneText, numberFormat, spokenAmount } from '../../shared/formatting/measure';
import { formatPercent, plural } from '../../shared/formatting/numbers';
import { createStyles, SCREEN_PADDING, space, useTheme } from '../../shared/theme';
import {
  AttemptsByDaySection,
  CurrentAttemptsTiles,
  EntrySection,
  RhythmSection,
} from './EntryInsights';
import { LiveStatTile } from './LiveStatTile';
import { PeriodBarChart } from './PeriodBarChart';

/** Statistics answers "what has all of this become?" (docs/03). */
export function StatisticsScreen({ detail }: { detail: CounterReadModel }) {
  const styles = useStyles();
  const { color, progress } = useTheme();
  const { counter } = detail;
  const q = useStatistics(counter);
  const { width } = useWindowDimensions();
  const unit = displayUnit(counter);
  const fmt = numberFormat(counter);
  const timed = counter.measure === 'time';
  /** Done or not (D-041): counts of completions, never sums or averages. */
  const check = counter.measure === 'check';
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
  const fraction = progressFraction(s.currentTotal, counter.target, counter.goal);
  /** In one go: every figure is an attempt, never a sum of attempts. */
  const oneGo = counter.goal === 'single';
  const heroLabel = check
    ? 'Times completed'
    : timed
      ? oneGo
        ? 'Longest session ever'
        : 'Total time'
      : oneGo
        ? 'Best attempt ever'
        : 'All-time total';
  const noun = periodNoun(counter.period);
  const chartWidth = width - SCREEN_PADDING * 2 - space.lg * 2;

  return (
    <Screen>
      <View
        style={styles.hero}
        accessible
        accessibilityLabel={`${heroLabel} ${timed ? spokenAmount(counter, s.lifetimeTotal) : fmt(s.lifetimeTotal)}${unit ? ` ${unit}` : ''}. ${plural(s.entryCount, 'entry', 'entries')} since ${mediumDate(s.trackingSince)}.`}
      >
        <Text style={styles.heroLabel}>{heroLabel}</Text>
        <Text style={styles.heroValue}>
          {fmt(s.lifetimeTotal)}
          {unit ? <Text style={styles.heroUnit}> {unit}</Text> : null}
        </Text>
        <Text style={styles.heroSub}>
          {check ? (
            `Since ${mediumDate(s.trackingSince)}, ${plural(s.trackingDays, 'day')} of tracking.`
          ) : (
            <>
              {plural(
                s.entryCount,
                timed ? 'session' : oneGo ? 'attempt' : 'entry',
                timed ? 'sessions' : oneGo ? 'attempts' : 'entries',
              )}{' '}
              since {mediumDate(s.trackingSince)}, {plural(s.trackingDays, 'day')} of tracking.
            </>
          )}
        </Text>
      </View>

      <Section title="Current progress">
        <View style={styles.tiles}>
          <LiveStatTile
            label={oneGo ? `${PERIOD_THIS[counter.period]}, best` : PERIOD_THIS[counter.period]}
            value={s.currentTotal}
            format={(n) =>
              check
                ? doneText(s.currentTotal)
                : counter.target != null
                  ? `${fmt(n)} / ${fmt(counter.target)}`
                  : fmt(n)
            }
            // The Dashboard's colours: the ramp toward a target, the accent without one.
            tint={fraction != null ? progress.textAt(Math.min(1, fraction)) : color.accent}
            unit={unit || undefined}
            caption={repeating ? windowRange(s.currentWindow) : undefined}
          />
          <CurrentAttemptsTiles counter={counter} insights={s.insights} />
          <StatTile
            label="Active days, last 30"
            value={String(s.activeDaysLast30)}
            caption={`${plural(s.activeDays, 'active day')} in total`}
          />
        </View>
      </Section>

      <AttemptsByDaySection counter={counter} insights={s.insights} today={detail.today} />

      <EntrySection counter={counter} insights={s.insights} />

      <Section title={repeating ? `Progress by ${noun}` : 'Progress over time'}>
        <Card>
          <PeriodBarChart
            bars={s.chart.bars}
            target={s.chart.target}
            width={chartWidth}
            unit={unit}
            format={fmt}
            caption={s.chart.caption}
          />
        </Card>
      </Section>

      {repeating && !check ? (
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
              label={oneGo ? `Average best per ${noun}` : `Average per ${noun}`}
              value={s.averagePerCompletedPeriod != null ? fmt(s.averagePerCompletedPeriod) : '—'}
              unit={s.averagePerCompletedPeriod != null ? unit || undefined : undefined}
            />
            <StatTile
              label={`Best ${noun}`}
              value={s.bestPeriod ? fmt(s.bestPeriod.total) : '—'}
              unit={s.bestPeriod ? unit || undefined : undefined}
              caption={s.bestPeriod ? windowRange(s.bestPeriod.window) : undefined}
            />
          </View>
        </Section>
      ) : null}

      {repeating && counter.target != null && s.targetHits != null ? (
        <Section
          title={check ? 'Completed' : oneGo ? 'Target in one go' : 'Target'}
          footer={
            check
              ? `A ${noun} still open only counts once it’s done — an unfinished ${noun} is never a miss.`
              : `${oneGo ? 'A period counts when one attempt reaches the target. ' : ''}Periods still in progress only count once their target is reached — an unfinished period is never a miss.`
          }
        >
          <View style={styles.tiles}>
            <StatTile
              label={check ? `${noun[0]!.toUpperCase()}${noun.slice(1)}s done` : 'Targets reached'}
              value={String(s.targetHits)}
              caption={`of ${plural(s.targetEvaluatedPeriods ?? 0, noun)}`}
            />
            <StatTile
              label={check ? 'Completion rate' : 'Hit rate'}
              value={s.targetHitRate != null ? formatPercent(s.targetHitRate) : '—'}
            />
          </View>
        </Section>
      ) : null}

      {!repeating && counter.target != null && !check ? (
        <Section title={oneGo ? 'Target in one go' : 'Target'}>
          <View style={styles.tiles}>
            {oneGo ? (
              // All or nothing: no percentage toward a target attempts don't add up to.
              <StatTile
                label="Reached in one go"
                value={s.lifetimeTotal >= counter.target ? 'Yes' : 'Not yet'}
                caption={`Best ${fmt(s.lifetimeTotal)} of ${fmt(counter.target)}`}
              />
            ) : (
              <StatTile
                label="Toward target"
                value={formatPercent(Math.min(1, s.lifetimeTotal / counter.target))}
                caption={
                  s.lifetimeTotal >= counter.target
                    ? 'Reached'
                    : `${fmt(counter.target - s.lifetimeTotal)} to go`
                }
              />
            )}
          </View>
        </Section>
      ) : null}

      <RhythmSection counter={counter} insights={s.insights} />
    </Screen>
  );
}

const useStyles = createStyles(({ color, type }) => ({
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
}));
