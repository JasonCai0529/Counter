import { View } from 'react-native';
import { Text } from '../../shared/components/Text';

import { Icon } from '../../shared/components';
import { createStyles, useTheme } from '../../shared/theme';
import { COUNT_STYLE_LABEL, type CountStyle } from './countStyles';

/**
 * A small picture of what each counting style does, so the words can stay
 * short. Each style takes a step along the progress ramp; choosing one fills
 * its badge the way the Add button fills.
 */
const LOOK: Record<CountStyle, { glyph: string | 'play' | 'check'; step: number }> = {
  tap: { glyph: '+1', step: 0 },
  amount: { glyph: '+12', step: 2 },
  timer: { glyph: 'play', step: 3 },
  single: { glyph: '10', step: 5 },
  complete: { glyph: 'check', step: 6 },
};

function CountStyleBadge({ style, selected }: { style: CountStyle; selected: boolean }) {
  const styles = useStyles();
  const { color, progress: ramps } = useTheme();
  const { glyph, step } = LOOK[style];
  const tint = selected ? color.white : ramps.textRamp[step]!;
  return (
    <View style={[styles.badge, selected && { backgroundColor: ramps.faceRamp[step] }]}>
      {glyph === 'play' || glyph === 'check' ? (
        <Icon name={glyph} size={glyph === 'check' ? 22 : 18} tint={tint} />
      ) : (
        <Text style={[styles.glyph, { color: tint }]} numberOfLines={1}>
          {glyph}
        </Text>
      )}
    </View>
  );
}

const option = (value: CountStyle, detail: string) => ({
  value,
  title: COUNT_STYLE_LABEL[value],
  detail,
  leading: (selected: boolean) => <CountStyleBadge style={value} selected={selected} />,
});

/** The badge shows how each style counts; the words only say what it suits. */
export const COUNT_STYLE_OPTIONS = [
  option('tap', 'Sessions, workouts, applications'),
  option('amount', 'Pages, miles, reps'),
  option('timer', 'Study, practice, reading'),
  option('single', 'Your best single try counts'),
  option('complete', 'Finish the paper, call home'),
];

const useStyles = createStyles(({ color }) => ({
  badge: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: color.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyph: { fontSize: 17, fontWeight: '800', fontVariant: ['tabular-nums'], letterSpacing: -0.3 },
}));
