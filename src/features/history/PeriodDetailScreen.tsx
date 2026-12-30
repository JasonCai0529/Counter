import { Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useSharedValue, withSequence, withTiming } from 'react-native-reanimated';

import type { CounterReadModel } from '../../data/queries/readModels';
import { dayHeading, PERIOD_THIS, periodLeaf, windowRange } from '../../domain/period/format';
import { lastDateOf, windowFromKey } from '../../domain/period/periods';
import { haptics } from '../../platform/haptics/haptics';
import { useWindowTotal } from '../../services/queries';
import { CalendarLeaf, confirm, EmptyState, Screen } from '../../shared/components';
import { Text } from '../../shared/components/Text';
import { formatDuration } from '../../shared/formatting/duration';
import { displayUnit, doneText, numberFormat, spokenAmount } from '../../shared/formatting/measure';
import { formatValue, plural } from '../../shared/formatting/numbers';
import { useToday } from '../../shared/hooks/useToday';
import { createStyles, FONT, radius, SCREEN_PADDING, space, useTheme } from '../../shared/theme';
import { usePastEntryWithUndo } from '../counter/amount/usePastEntry';
import { CounterAddButton } from '../counter/interaction/CounterAddButton';
import { CounterProgressRing, RING_HOLE } from '../counter/interaction/CounterProgressRing';
import { EntriesList } from './EntriesList';

const PRESS_MS = 70;

/**
 * An earlier day (or week, or month) as its own Counter page (D-048): the
 * Counter's ring at that period's total, its entries below, and an Add that
 * records for that period. A banner says so the whole time, and the first
 * add of a visit asks first. The past still fills quietly (D-036): no MICRO,
 * no CEREMONY. The current period belongs to the Counter screen.
 */
export function PeriodDetailScreen({
  detail,
  periodKey,
}: {
  detail: CounterReadModel;
  periodKey: string;
}) {
  const styles = useStyles();
  const { color } = useTheme();
  const { counter } = detail;
  const window = windowFromKey(counter.period, counter.anchorDate, periodKey);
  const total = useWindowTotal(counter.id, window, counter.goal);
  const today = useToday();
  const past = usePastEntryWithUndo(counter, space.xs);
  /** Adds not yet confirmed by the database, so the ring answers at once. */
  const [pending, setPending] = useState(0);
  const confirmed = useRef(false);

  const targeted = counter.target != null;
  const oneGo = counter.goal === 'single';
  const timed = counter.measure === 'time';
  const check = counter.measure === 'check';
  const t = (total.data?.total ?? 0) + pending;
  const fraction = targeted ? Math.min(1, t / counter.target!) : 0;

  const progress = useSharedValue(fraction);
  const pulse = useSharedValue(1);
  const press = useSharedValue(0);
  useEffect(() => {
    progress.value = withTiming(fraction, { duration: 320 });
  }, [fraction, progress]);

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
  // The current period's Add (with MICRO and CEREMONY) lives on the Counter screen.
  const isCurrent = window.start === detail.window.start;

  const daily = counter.period === 'daily';
  const lastDay = lastDateOf(window);
  const when = daily ? dayHeading(window.start, today) : windowRange(window);
  const leaf = periodLeaf(window, today);
  const thatPeriod = daily ? when : counter.period === 'weekly' ? 'that week' : 'that month';
  const reached = targeted && t >= counter.target!;
  const addable =
    !isCurrent &&
    (!check || !reached) &&
    past.range != null &&
    lastDay != null &&
    lastDay <= past.range.last &&
    window.start >= past.range.first;
  /** A tap Counter's daily +1, or a check Counter's done, records at once; the rest use the sheet. */
  const direct = daily && (check || (counter.mode === 'tap' && !timed));

  const fmt = numberFormat(counter);
  const unit = displayUnit(counter);
  const spoken = [
    `${isCurrent ? '' : `${when}: `}${check ? doneText(t) : `${oneGo ? 'best attempt ' : ''}${timed ? spokenAmount(counter, t) : fmt(t)}${targeted ? ` of ${timed ? spokenAmount(counter, counter.target!) : fmt(counter.target!)}` : ''}${unit ? ` ${unit}` : ''}`}`,
    total.data ? plural(total.data.entryCount, 'entry', 'entries') : null,
    reached && !check ? 'target reached' : null,
  ]
    .filter(Boolean)
    .join(', ');

  /** Once per visit: this changes a day that has passed. */
  const askFirst = async () => {
    if (confirmed.current) return true;
    const ok = await confirm({
      title: check ? `Mark ${when} as done?` : `Add to ${when}?`,
      message: `${when} has passed. What you add here is recorded for ${daily ? 'that day' : thatPeriod}, not today.`,
      confirmLabel: check ? 'Mark done' : 'Add',
    });
    confirmed.current = ok;
    return ok;
  };

  const add = async () => {
    if (!addable || lastDay == null) return;
    if (!direct) {
      // The sheet names the day and previews the change before anything is saved.
      past.open(lastDay);
      return;
    }
    if (!(await askFirst())) return;
    haptics.progressPress();
    pulse.value = withSequence(
      withTiming(1.03, { duration: 90 }),
      withTiming(1, { duration: 220 }),
    );
    setPending((p) => p + 1);
    try {
      await past.record({ localDate: lastDay, value: 1, note: null });
    } catch (e) {
      past.fail(e);
    } finally {
      setPending((p) => p - 1);
    }
  };

  const target = targeted
    ? timed
      ? formatDuration(counter.target!)
      : formatValue(counter.target!)
    : null;
  const label = check ? (reached ? 'Done' : 'Mark done') : counter.mode === 'tap' ? '+1' : '+';

  const header = (
    <View style={styles.header}>
      {isCurrent ? null : (
        <View style={styles.banner} accessibilityRole="text">
          {leaf ? <CalendarLeaf band={leaf.band} body={leaf.body} size="xs" muted={false} /> : null}
          <Text style={styles.bannerText}>
            {daily ? 'A past day.' : `A past ${counter.period === 'weekly' ? 'week' : 'month'}.`}{' '}
            {addable
              ? `Anything you add counts for ${daily ? when : thatPeriod}, not today.`
              : 'Its entries are below.'}
          </Text>
        </View>
      )}

      <View style={styles.card} accessible accessibilityLabel={spoken}>
        <CounterProgressRing
          progress={progress}
          pulse={pulse}
          targetless={!targeted}
          solid={oneGo || check}
          tickColor={color.card}
          footer={
            target ? (
              <Text style={styles.targetValue}>{target}</Text>
            ) : (
              <Text style={styles.caption}>{isCurrent ? PERIOD_THIS[counter.period] : when}</Text>
            )
          }
        >
          <View style={styles.readout}>
            <Text style={styles.bigNumber} numberOfLines={1} adjustsFontSizeToFit>
              {!total.data
                ? ' '
                : check
                  ? t >= 1
                    ? 'Done'
                    : '—'
                  : timed
                    ? formatDuration(t)
                    : fmt(t)}
            </Text>
            {unit && !check && !timed ? (
              <Text style={styles.unit} numberOfLines={1}>
                {unit}
              </Text>
            ) : null}
            {oneGo ? (
              <Text style={styles.caption}>{timed ? 'longest session' : 'best attempt'}</Text>
            ) : null}
          </View>
        </CounterProgressRing>
      </View>

      {addable ? (
        <View style={styles.addZone}>
          <CounterAddButton
            progress={progress}
            press={press}
            label={check ? '✓' : label}
            accessibilityLabel={
              check
                ? `Mark ${when} as done`
                : counter.mode === 'tap' && direct
                  ? `Add one to ${when}`
                  : `Add to ${when}`
            }
            accessibilityHint={`Records for ${when}, not today`}
            onPressIn={() => {
              press.value = withTiming(1, { duration: PRESS_MS });
            }}
            onPressOut={() => {
              press.value = withTiming(0, { duration: PRESS_MS * 2 });
              void add();
            }}
            onAccessibilityTap={() => void add()}
          />
        </View>
      ) : null}
      <Text style={styles.hint}>Tap an entry to change or delete it.</Text>
    </View>
  );

  return (
    <View style={styles.fill}>
      <Stack.Screen options={{ title: `${counter.title} · ${when}` }} />
      <EntriesList
        counter={counter}
        window={window}
        emptyTitle={
          daily ? 'Nothing was recorded that day.' : 'Nothing was recorded in this period.'
        }
        header={header}
      />
      {past.overlay}
    </View>
  );
}

const useStyles = createStyles(({ color, type, progress: ramps }) => ({
  fill: { flex: 1 },
  header: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: space.sm,
    alignItems: 'center',
    gap: space.md,
  },
  banner: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.control,
    backgroundColor: color.notice,
  },
  bannerText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: color.textPrimary,
    lineHeight: 19,
  },
  card: { alignItems: 'center', padding: 14, borderRadius: 40, backgroundColor: color.card },
  readout: { alignItems: 'center' },
  bigNumber: {
    fontFamily: FONT.display,
    color: color.textPrimary,
    fontSize: 72,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    width: RING_HOLE,
  },
  unit: {
    marginTop: -6,
    maxWidth: RING_HOLE,
    color: color.textSecondary,
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: 0.6,
  },
  targetValue: {
    color: ramps.textRamp[ramps.textRamp.length - 1],
    fontSize: 26,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  caption: { color: color.textSecondary, fontSize: 13, fontWeight: '700' },
  addZone: { marginTop: -space.xs },
  hint: { ...type.caption, fontWeight: '500', alignSelf: 'flex-start' },
}));
