import { View } from 'react-native';

import type { Counter } from '../../domain/counter/types';
import { PERIOD_THIS, shortDate } from '../../domain/period/format';
import {
  type DayPart,
  type InsightsReadModel,
  RHYTHM_MIN_DAYS,
} from '../../domain/statistics/insights';
import { Section, StatTile } from '../../shared/components';
import { amountText, displayUnit, numberFormat } from '../../shared/formatting/measure';
import { formatValue, plural } from '../../shared/formatting/numbers';
import { createStyles, space } from '../../shared/theme';

/**
 * Statistics that depend on what a Counter measures (D-056). The period
 * figures say how each day or week went; these say what single entries
 * add up to: attempts and personal bests for one-go Counters, the typical
 * entry or session for amounts and timers, and when progress happens.
 */

const WEEKDAYS_PLURAL = 'Sundays Mondays Tuesdays Wednesdays Thursdays Fridays Saturdays'.split(
  ' ',
);

const DAY_PARTS: Record<DayPart, { name: string; hours: string }> = {
  early: { name: 'Early morning', hours: '5 – 8 AM' },
  morning: { name: 'Morning', hours: '8 AM – 12 PM' },
  afternoon: { name: 'Afternoon', hours: '12 – 5 PM' },
  evening: { name: 'Evening', hours: '5 – 9 PM' },
  night: { name: 'Night', hours: '9 PM – 5 AM' },
};

/** How a Counter's entries are named: attempts, sessions or entries. */
function entryNoun(counter: Counter): { one: string; many: string } {
  if (counter.measure === 'time') return { one: 'session', many: 'sessions' };
  if (counter.goal === 'single') return { one: 'attempt', many: 'attempts' };
  return { one: 'entry', many: 'entries' };
}

const capitalized = (s: string) => `${s[0]!.toUpperCase()}${s.slice(1)}`;

/** "102 push-ups in all", "5h 20m in all". */
function inAll(counter: Counter, n: number): string {
  return `${amountText(counter, n)} in all`;
}

/** The current period's attempts, for one-go Counters that repeat (all time is the Attempts section). */
export function CurrentAttemptsTile({
  counter,
  insights,
}: {
  counter: Counter;
  insights: InsightsReadModel;
}) {
  if (counter.goal !== 'single' || counter.period === 'lifetime') return null;
  const { many } = entryNoun(counter);
  const { entries, sum } = insights.current;
  return (
    <StatTile
      label={`${PERIOD_THIS[counter.period]}, ${many}`}
      value={formatValue(entries)}
      caption={entries > 0 ? inAll(counter, sum) : undefined}
    />
  );
}

/**
 * Attempts (one-go), sessions (timers) or entries (amounts). Tap and check
 * Counters have no section: every tap is one, and a check is done or not.
 */
export function EntrySection({
  counter,
  insights: s,
}: {
  counter: Counter;
  insights: InsightsReadModel;
}) {
  const styles = useStyles();
  if (counter.mode !== 'amount' || counter.measure === 'check' || s.entries === 0) return null;
  const unit = displayUnit(counter) || undefined;
  const fmt = numberFormat(counter);
  const noun = entryNoun(counter);
  const title = capitalized(noun.many);

  if (counter.goal === 'single') {
    const bests = s.bests;
    return (
      <Section title={title} footer={`Every ${noun.one} counts here, not only your best.`}>
        <View style={styles.tiles}>
          <StatTile
            label={`All ${noun.many}`}
            value={formatValue(s.entries)}
            caption={inAll(counter, s.sum)}
          />
          <StatTile label={`Average ${noun.one}`} value={fmt(s.average)} unit={unit} />
          {counter.target != null && s.reachedTarget != null ? (
            <StatTile
              label={`Reached ${amountText(counter, counter.target)}`}
              value={formatValue(s.reachedTarget)}
              caption={`of ${plural(s.entries, noun.one, noun.many)}`}
            />
          ) : null}
          {bests ? (
            <StatTile
              label="Beat your best"
              value={
                bests.beaten === 0
                  ? 'Not yet'
                  : bests.beaten === 1
                    ? 'Once'
                    : `${formatValue(bests.beaten)} times`
              }
              caption={
                bests.latestDate
                  ? `Latest ${shortDate(bests.latestDate)}, up from ${amountText(counter, bests.first)}`
                  : 'Your first day’s best still stands'
              }
            />
          ) : null}
        </View>
      </Section>
    );
  }

  return (
    <Section title={title}>
      <View style={styles.tiles}>
        <StatTile
          label={`Average ${noun.one}`}
          value={fmt(s.average)}
          unit={unit}
          caption={`across ${plural(s.entries, noun.one, noun.many)}`}
        />
        {s.largest ? (
          <StatTile
            label={counter.measure === 'time' ? 'Longest session' : 'Largest entry'}
            value={fmt(s.largest.value)}
            unit={unit}
            caption={shortDate(s.largest.date)}
          />
        ) : null}
        <PerActiveDayTile counter={counter} insights={s} />
        {counter.period === 'daily' ? (
          // A daily Counter's busiest day is already its best day, above.
          <StatTile
            label={`${capitalized(noun.many)} a day`}
            value={formatValue(s.entriesPerActiveDay)}
            caption="on active days"
          />
        ) : (
          <BusiestDayTile counter={counter} insights={s} />
        )}
      </View>
    </Section>
  );
}

function PerActiveDayTile({
  counter,
  insights: s,
}: {
  counter: Counter;
  insights: InsightsReadModel;
}) {
  return (
    <StatTile
      label="Per active day"
      value={numberFormat(counter)(s.perActiveDay)}
      unit={displayUnit(counter) || undefined}
      caption={`on ${plural(s.activeDays, 'active day')}`}
    />
  );
}

function BusiestDayTile({
  counter,
  insights: s,
}: {
  counter: Counter;
  insights: InsightsReadModel;
}) {
  if (!s.busiestDay) return null;
  return (
    <StatTile
      label="Busiest day"
      value={numberFormat(counter)(s.busiestDay.total)}
      unit={displayUnit(counter) || undefined}
      caption={shortDate(s.busiestDay.date)}
    />
  );
}

/**
 * When progress tends to happen: the weekday and part of the day with the
 * most active days. Tap Counters also get their day-to-day figures here.
 */
export function RhythmSection({
  counter,
  insights: s,
}: {
  counter: Counter;
  insights: InsightsReadModel;
}) {
  const styles = useStyles();
  const tap = counter.mode === 'tap' && counter.measure !== 'check';
  if (s.entries === 0 || (!tap && s.rhythm == null)) return null;
  const check = counter.measure === 'check';
  const { weekday, dayPart } = s.rhythm ?? { weekday: null, dayPart: null };
  const ofDays = (days: number) => `${formatValue(days)} of ${plural(s.activeDays, 'day')}`;

  return (
    <Section
      title={check ? 'When you do it' : 'Your rhythm'}
      footer={
        s.rhythm
          ? undefined
          : `When you’re most active appears after ${RHYTHM_MIN_DAYS} active days.`
      }
    >
      <View style={styles.tiles}>
        {tap ? <PerActiveDayTile counter={counter} insights={s} /> : null}
        {tap && counter.period !== 'daily' ? (
          <BusiestDayTile counter={counter} insights={s} />
        ) : null}
        {s.rhythm ? (
          <>
            <StatTile
              label={check ? 'Most often done on' : 'Most active on'}
              value={weekday ? WEEKDAYS_PLURAL[weekday.key]! : 'Any day'}
              caption={weekday ? ofDays(weekday.days) : 'No day stands out yet'}
            />
            <StatTile
              label={check ? 'Usually done' : 'Most active time'}
              value={dayPart ? DAY_PARTS[dayPart.key].name : 'It varies'}
              caption={
                dayPart
                  ? `${DAY_PARTS[dayPart.key].hours}, ${ofDays(dayPart.days)}`
                  : 'No time stands out yet'
              }
            />
          </>
        ) : null}
      </View>
    </Section>
  );
}

const useStyles = createStyles(() => ({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
}));
