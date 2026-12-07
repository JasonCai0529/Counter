import { StyleSheet, View } from 'react-native';
import { Text } from '../../shared/components/Text';

import { Icon } from '../../shared/components';
import { color, FACE_RAMP, TEXT_RAMP } from '../../shared/theme';
import type { CountStyle } from './CreateCounterScreen';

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

export function CountStyleBadge({ style, selected }: { style: CountStyle; selected: boolean }) {
  const { glyph, step } = LOOK[style];
  const tint = selected ? color.white : TEXT_RAMP[step]!;
  return (
    <View style={[styles.badge, selected && { backgroundColor: FACE_RAMP[step] }]}>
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

const styles = StyleSheet.create({
  badge: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: '#E3ECE6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyph: { fontSize: 17, fontWeight: '800', fontVariant: ['tabular-nums'], letterSpacing: -0.3 },
});
