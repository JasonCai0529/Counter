import { Pressable, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { Icon, Screen, Section } from '../../shared/components';
import { Text } from '../../shared/components/Text';
import { haptics } from '../../platform/haptics/haptics';
import { preferences } from '../../platform/preferences/preferences';
import {
  createStyles,
  radius,
  rampColorAt,
  setTheme,
  space,
  type Theme,
  THEMES,
  useTheme,
} from '../../shared/theme';
import { MiniGauge } from '../dashboard/MiniGauge';

/** How far the preview's ring and button sit along the ramp. */
const PREVIEW_FRACTION = 0.7;

/**
 * Settings → Theme (D-053). Each theme recolours the whole app at once; the
 * preview at the top shows the chosen one on a Counter, and each swatch is
 * drawn in its own colours so they can be compared side by side.
 */
export function ThemeScreen() {
  const styles = useStyles();
  const theme = useTheme();

  const choose = (next: Theme) => {
    if (next.id === theme.id) return;
    haptics.selection();
    setTheme(next.id);
    preferences.setThemeId(next.id);
  };

  return (
    <Screen>
      <Preview theme={theme} />
      <Section
        title="Choose a theme"
        footer="The app icon and launch screen keep their original colours."
      >
        <View style={styles.grid} accessibilityRole="radiogroup">
          {THEMES.map((t) => (
            <Choice key={t.id} theme={t} selected={t.id === theme.id} onPress={() => choose(t)} />
          ))}
        </View>
      </Section>
    </Screen>
  );
}

/** The chosen theme on a small Counter: ring, number, Add button and a button in the accent. */
function Preview({ theme }: { theme: Theme }) {
  const styles = useStyles();
  const { color, progress } = theme;
  return (
    <View style={styles.preview} accessible accessibilityLabel={`${theme.name}. ${theme.mood}.`}>
      {/* Keyed by theme so a new choice fades in rather than snapping. */}
      <Animated.View key={theme.id} entering={FadeIn.duration(240)} style={styles.previewInner}>
        <View style={styles.previewCounter}>
          <MiniGauge size={96} fraction={PREVIEW_FRACTION}>
            <Text style={[styles.previewNumber, { color: progress.textAt(PREVIEW_FRACTION) }]}>
              14
            </Text>
          </MiniGauge>
          <View style={styles.previewText}>
            <Text style={styles.previewName}>{theme.name}</Text>
            <Text style={styles.previewMood}>{theme.mood}</Text>
            <View style={styles.previewActions}>
              <View
                style={[
                  styles.previewAdd,
                  {
                    backgroundColor: rampColorAt(progress.faceRamp, PREVIEW_FRACTION),
                    borderBottomColor: rampColorAt(progress.baseRamp, PREVIEW_FRACTION),
                  },
                ]}
              >
                <Text style={styles.previewAddText}>+1</Text>
              </View>
              <View style={[styles.previewPill, { backgroundColor: color.accent }]}>
                <Text style={[styles.previewPillText, { color: color.onAccent }]}>Save</Text>
              </View>
            </View>
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

function Choice({
  theme,
  selected,
  onPress,
}: {
  theme: Theme;
  selected: boolean;
  onPress: () => void;
}) {
  const styles = useStyles();
  const current = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.choice, pressed && styles.choicePressed]}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`${theme.name}, ${theme.mood}`}
      testID={`theme-${theme.id}`}
    >
      <View style={[styles.swatchFrame, selected && { borderColor: current.color.accent }]}>
        <Swatch theme={theme} selected={selected} />
      </View>
      <Text style={[styles.choiceName, selected && { color: current.color.accent }]}>
        {theme.name}
      </Text>
      <Text style={styles.choiceMood} numberOfLines={2}>
        {theme.mood}
      </Text>
    </Pressable>
  );
}

const SWATCH = 60;
const SWATCH_BAND = 9;
const SWATCH_SLICES = 30;
/** The Counter ring's shape: 300° open at the bottom. */
const SWATCH_SWEEP = 300;

/** The theme's progress ramp on a small dial, drawn in its own colours. */
function Swatch({ theme, selected }: { theme: Theme; selected: boolean }) {
  const styles = useStyles();
  const c = SWATCH / 2;
  const r = c - SWATCH_BAND / 2;
  const start = -SWATCH_SWEEP / 2;
  const point = (deg: number) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return `${(c + r * Math.cos(rad)).toFixed(2)} ${(c + r * Math.sin(rad)).toFixed(2)}`;
  };
  return (
    <View>
      <Svg width={SWATCH} height={SWATCH}>
        <Circle cx={c} cy={c} r={r - SWATCH_BAND / 2} fill={theme.color.background} />
        {Array.from({ length: SWATCH_SLICES }, (_, i) => {
          const from = start + (SWATCH_SWEEP * i) / SWATCH_SLICES;
          const last = i === SWATCH_SLICES - 1;
          const to = start + (SWATCH_SWEEP * (i + 1)) / SWATCH_SLICES + (last ? 0 : 0.6);
          return (
            <Path
              key={i}
              d={`M ${point(from)} A ${r} ${r} 0 0 1 ${point(to)}`}
              stroke={theme.progress.at(i / (SWATCH_SLICES - 1))}
              strokeWidth={SWATCH_BAND}
              strokeLinecap={i === 0 || last ? 'round' : 'butt'}
              fill="none"
            />
          );
        })}
      </Svg>
      {selected ? (
        <View style={styles.swatchCheck} pointerEvents="none">
          <Icon name="check" size={22} tint={theme.color.accent} strokeWidth={3} />
        </View>
      ) : null}
    </View>
  );
}

const useStyles = createStyles(({ color, type }) => ({
  preview: {
    borderRadius: radius.card,
    backgroundColor: color.white,
    padding: space.md,
    overflow: 'hidden',
  },
  previewInner: { gap: space.md },
  previewCounter: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  previewNumber: { ...type.tileNumber },
  previewText: { flex: 1, gap: 2 },
  previewName: { ...type.sectionTitle },
  previewMood: { ...type.secondary },
  previewActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginTop: space.sm,
  },
  previewAdd: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderBottomWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewAddText: {
    color: color.onProgress,
    fontSize: 16,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  previewPill: {
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    borderRadius: radius.pill,
  },
  previewPillText: { fontSize: 15, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.lg },
  choice: { width: '33.33%', alignItems: 'center', paddingHorizontal: space.xxs, gap: 2 },
  choicePressed: { opacity: 0.7 },
  swatchFrame: {
    padding: 3,
    borderRadius: SWATCH,
    borderWidth: 2.5,
    borderColor: 'transparent',
    marginBottom: space.xxs,
  },
  swatchCheck: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceName: { ...type.bodyStrong, fontSize: 15, textAlign: 'center' },
  choiceMood: { ...type.caption, fontWeight: '500', textAlign: 'center' },
}));
