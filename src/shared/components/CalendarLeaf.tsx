import { StyleSheet, View } from 'react-native';

import { createStyles, FONT, useTheme } from '../theme';
import { Icon } from './Icon';
import { Text } from './Text';

const SIZES = {
  xs: {
    w: 28,
    band: 9,
    body: 23,
    bandFont: 6.5,
    bodyFont: 13,
    radius: 6,
    under: 2,
    stamp: 13,
    check: 8,
  },
  sm: {
    w: 46,
    band: 15,
    body: 37,
    bandFont: 10,
    bodyFont: 21,
    radius: 9,
    under: 3,
    stamp: 18,
    check: 11,
  },
  lg: {
    w: 60,
    band: 19,
    body: 49,
    bandFont: 12,
    bodyFont: 28,
    radius: 12,
    under: 4,
    stamp: 22,
    check: 13,
  },
  /** Today's page at the top of the Dashboard. */
  xl: {
    w: 70,
    band: 21,
    body: 55,
    bandFont: 13,
    bodyFont: 32,
    radius: 14,
    under: 4,
    stamp: 24,
    check: 14,
  },
} as const;

export type CalendarLeafSize = keyof typeof SIZES;

/**
 * A page torn from a calendar: a label on the band (the month, or the year
 * for a whole month) and the day below. The page fills from the bottom by
 * `fraction` in the progress colours, and `done` adds a check on the corner.
 * A page from the past has the next page peeking out behind it; the current
 * one (`torn={false}`) is still on the pad, and a day `ahead` is a blank page
 * further down it (D-051). Every page of a size is the same
 * width, so dates line up down a list. Decorative: callers speak the date.
 */
export function CalendarLeaf({
  band,
  body,
  fraction = 0,
  done = false,
  torn = true,
  muted,
  ahead = false,
  size = 'sm',
}: {
  band: string;
  body: string;
  fraction?: number;
  done?: boolean;
  torn?: boolean;
  /** Greys the page: by default, a past page with nothing on it. */
  muted?: boolean;
  /** A day still to come: a plain page, nothing filled, nothing torn. */
  ahead?: boolean;
  size?: CalendarLeafSize;
}) {
  const styles = useStyles();
  const { color, progress: ramps } = useTheme();
  const s = SIZES[size];
  const p = ahead ? 0 : Math.max(0, Math.min(1, fraction));
  const tone = ramps.at(p);
  const h = s.band + s.body;
  const grey = ahead || (muted ?? (p === 0 && torn));
  if (ahead) torn = false;
  return (
    <View
      style={{ width: s.w + s.under, height: h + s.under }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {torn ? (
        <View
          style={[
            styles.under,
            { left: s.under, top: s.under, width: s.w, height: h, borderRadius: s.radius },
          ]}
        />
      ) : null}
      <View
        style={[
          styles.leaf,
          { width: s.w, height: h, borderRadius: s.radius },
          !torn && !ahead && { borderColor: color.accent, borderWidth: 1.5 },
        ]}
      >
        <View
          style={[
            styles.band,
            {
              height: s.band,
              backgroundColor:
                p > 0
                  ? tone
                  : ahead
                    ? color.surface
                    : !torn
                      ? color.accent
                      : grey
                        ? color.surface
                        : ramps.targetless,
            },
          ]}
        >
          <Text
            style={[
              styles.bandText,
              {
                fontSize: s.bandFont,
                color: grey ? color.textSecondary : color.white,
              },
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {band}
          </Text>
        </View>
        <View style={styles.body}>
          {p > 0 ? (
            <View
              style={[
                styles.fill,
                { height: s.body * p, backgroundColor: tone, opacity: done ? 0.2 : 0.14 },
              ]}
            />
          ) : null}
          <Text
            style={[
              styles.bodyText,
              { fontSize: s.bodyFont },
              grey && !ahead && { color: color.textSecondary },
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {body}
          </Text>
        </View>
      </View>
      {done ? (
        <View
          style={[
            styles.stamp,
            {
              width: s.stamp,
              height: s.stamp,
              borderRadius: s.stamp / 2,
              right: -s.stamp * 0.45,
              top: -s.stamp * 0.45,
              backgroundColor: tone,
            },
          ]}
        >
          <Icon name="check" size={s.check} tint={color.white} />
        </View>
      ) : null}
    </View>
  );
}

const useStyles = createStyles(({ color }) => ({
  under: {
    position: 'absolute',
    backgroundColor: color.field,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.surface,
  },
  leaf: {
    overflow: 'hidden',
    backgroundColor: color.white,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.surface,
  },
  band: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  bandText: { fontWeight: '800', letterSpacing: 0.6 },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  fill: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  bodyText: {
    fontFamily: FONT.display,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    color: color.textPrimary,
  },
  stamp: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: color.card,
  },
}));
