import { StyleSheet, View } from 'react-native';
import Animated, { type SharedValue, useAnimatedStyle } from 'react-native-reanimated';

/**
 * Sixteen pre-mounted discs. The prototype ran thirty 80 pt discs; on a
 * physical iPhone that overdraw made fast tapping feel laggy, so the burst
 * was lightened (fewer, smaller particles, same spread and motion).
 */
const COUNT = 16;
const COLORS = ['#FFC93C', '#FF6B6B', '#5CC8FF', '#8DEE99', '#D89AFF', '#2c19d6'];

type Spec = { angle: number; distance: number; delay: number; size: number; color: string };

// Fixed at module load: the same sixteen nodes animate on every tap.
const SPECS: Spec[] = Array.from({ length: COUNT }, (_, i) => {
  const spread = Math.PI * 0.86;
  const t = i / (COUNT - 1);
  const jitter = ((i * 37) % 11) / 11 - 0.5;
  return {
    angle: -Math.PI / 2 - spread / 2 + spread * t + jitter,
    distance: 66 + ((i * 53) % 44),
    delay: ((i * 29) % 7) * 0.018,
    size: 34 + ((i * 7) % 4) * 5,
    color: COLORS[i % COLORS.length]!,
  };
});

function Particle({ progress, spec }: { progress: SharedValue<number>; spec: Spec }) {
  const { angle, distance, delay, size, color } = spec;
  const style = useAnimatedStyle(() => {
    const raw = (progress.value - delay) / (1 - delay);
    const p = raw < 0 ? 0 : raw > 1 ? 1 : raw;
    if (p <= 0 || p >= 1) {
      return { opacity: 0, transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 0 }] };
    }
    const reach = 1 - (1 - p) * (1 - p); // ease-out: fast off the button, then settle
    const gravity = 78 * p * p;
    return {
      opacity: p < 0.12 ? p / 0.12 : 1 - (p - 0.12) / 0.88,
      transform: [
        { translateX: Math.cos(angle) * distance * reach },
        { translateY: Math.sin(angle) * distance * reach + gravity },
        { scale: 0.55 + 0.45 * (1 - p) },
      ],
    };
  });
  return <Animated.View style={[styles.particle, { width: size, height: size, borderRadius: size / 2, backgroundColor: color }, style]} />;
}

/**
 * Pre-mounted burst (protected). Nothing mounts or unmounts per press; the
 * caller reassigns `progress` (0 → withTiming(1)), which restarts rather than
 * queues.
 */
export function CounterParticles({ progress }: { progress: SharedValue<number> }) {
  return (
    <View style={styles.host} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {SPECS.map((spec, i) => (
        <Particle key={i} progress={progress} spec={spec} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  host: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  particle: { position: 'absolute', opacity: 0 },
});
