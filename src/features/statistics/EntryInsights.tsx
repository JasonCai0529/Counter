import { View } from 'react-native';
import { Text } from '../../shared/components/Text';

import type { Counter } from '../../domain/counter/types';
import type { CalendarDate } from '../../domain/period/calendarDate';
import { dayHeading, PERIOD_THIS, shortDate } from '../../domain/period/format';
import {
  type DayEntries,
  type DayPart,
  type InsightsReadModel,
  RHYTHM_MIN_DAYS,
} from '../../domain/statistics/insights';
import { Card, Section, StatTile } from '../../shared/components';
import { amountText, displayUnit, numberFormat } from '../../shared/formatting/measure';
import { formatValue, plural } from '../../shared/formatting/numbers';
import { createStyles, space, useTheme } from '../../shared/theme';
import { LiveStatTile } from './LiveStatTile';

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

/**
 * Today's attempts for a one-go Counter, whatever its period, and for weekly
 * and monthly ones the period's too (all time is the Attempts section).
 */
export function CurrentAttemptsTiles({
  counter,
  insights,
}: {
  counter: Counter;
  insights: InsightsReadModel;
}) {
  const { color } = useTheme();
  if (counter.goal !== 'single') return null;
  const { many } = entryNoun(counter);
  const { today, current } = insights;
  return (
    <>
      <LiveStatTile
        label={`Today, ${many}`}
        value={today.entries}
        tint={color.accent}
        caption={today.entries > 0 ? inAll(counter, today.sum) : 'None yet today'}
      />
      {counter.period === 'weekly' || counter.period === 'monthly' ? (
        <StatTile
          label={`${PERIOD_THIS[counter.period]}, ${many}`}
          value={formatValue(current.entries)}
          caption={current.entries > 0 ? inAll(counter, current.sum) : undefined}
        />
      ) : null}
    </>
  );
}

/**
 * A one-go Counter day by day: how many attempts each recent active day had
 * and what they added up to. Days without attempts aren't listed: a day off
 * is not a miss. Waits for a day other than today, which has its own tile.
 */
export function AttemptsByDaySection({
  counter,
  insights: s,
  today,
}: {
  counter: Counter;
  insights: InsightsReadModel;
  today: CalendarDate;
}) {
  const styles = useStyles();
  if (counter.goal !== 'single' || !s.recentDays.some((d) => d.date !== today)) return null;
  const { many } = entryNoun(counter);
  const most = Math.max(...s.recentDays.map((d) => d.sum));
  return (
    <Section
      title={`${capitalized(many)} by day`}
      footer={
        s.activeDays > s.recentDays.length
          ? `Your last ${s.recentDays.length} active days. Earlier days are in History.`
          : undefined
      }
    >
      <View style={styles.tiles}>
        <EntriesADayTile counter={counter} insights={s} />
        <PerActiveDayTile counter={counter} insights={s} />
      </View>
      <Card style={styles.days}>
        {s.recentDays.map((d) => (
          <DayRow key={d.date} counter={counter} day={d} today={today} share={d.sum / most} />
        ))}
      </Card>
    </Section>
  );
}

/** One day: its attempts and their sum, over a bar comparing it with the other days. */
function DayRow({
  counter,
  day,
  today,
  share,
}: {
  counter: Counter;
  day: DayEntries;
  today: CalendarDate;
  /** This day's sum as a part of the largest listed, 0..1. */
  share: number;
}) {
  const styles = useStyles();
  const { one, many } = entryNoun(counter);
  const isToday = day.date === today;
  const name = dayHeading(day.date, today);
  const count = plural(day.entries, one, many);
  const best = `${counter.measure === 'time' ? 'longest' : 'best'} ${amountText(counter, day.best)}`;
  return (
    <View
      style={styles.day}
      accessible
      accessibilityLabel={`${name}: ${count}, ${inAll(counter, day.sum)}, ${best}`}
    >
      <View style={styles.dayLine}>
        <Text style={[styles.dayName, isToday && styles.dayToday]}>{name}</Text>
        <Text style={styles.daySum}>{amountText(counter, day.sum)}</Text>
      </View>
      <View style={styles.track}>
        <View
          style={[
            styles.bar,
            isToday && styles.barToday,
            { width: `${Math.max(2, share * 100)}%` },
          ]}
        />
      </View>
      <Text style={styles.dayDetail}>{`${count}, ${best}`}</Text>
    </View>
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
          <EntriesADayTile counter={counter} insights={s} />
        ) : (
          <BusiestDayTile counter={counter} insights={s} />
        )}
      </View>
    </Section>
  );
}

function EntriesADayTile({
  counter,
  insights: s,
}: {
  counter: Counter;
  insights: InsightsReadModel;
}) {
  return (
    <StatTile
      label={`${capitalized(entryNoun(counter).many)} a day`}
      value={formatValue(s.entriesPerActiveDay)}
      caption="on active days"
    />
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

const useStyles = createStyles(({ color, progress, type }) => ({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  days: { gap: space.md },
  day: { gap: 5 },
  dayLine: { flexDirection: 'row', justifyContent: 'space-between', gap: space.sm },
  dayName: { fontSize: 16, fontWeight: '500', flexShrink: 1 },
  dayToday: { fontWeight: '700' },
  daySum: { fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  dayDetail: { ...type.caption, fontWeight: '500' },
  track: { height: 6, borderRadius: 3, backgroundColor: progress.track },
  bar: { height: 6, borderRadius: 3, backgroundColor: progress.targetless },
  barToday: { backgroundColor: color.accent },
}));
