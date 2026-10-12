import { router } from 'expo-router';
import { useRef, useState } from 'react';
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSharedValue, withSpring, withTiming, Easing } from 'react-native-reanimated';
import { SafeArea } from '../../shared/components/SafeArea';

import { haptics } from '../../platform/haptics/haptics';
import { preferences } from '../../platform/preferences/preferences';
import { PrimaryButton, TextButton } from '../../shared/components';
import { color, SCREEN_PADDING, space, type } from '../../shared/theme';
import { CounterAddButton } from '../counter/interaction/CounterAddButton';
import { CounterParticles } from '../counter/interaction/CounterParticles';
import { MiniGauge } from '../dashboard/MiniGauge';

const PAGES = [
  {
    title: 'Make progress feel like progress.',
    body: 'Real results take a while to show. Counter makes each thing you do visible today, and lets you watch it add up.',
  },
  {
    title: 'You decide what counts.',
    body: 'A workout, twenty minutes of practice, five applications, a chapter. Set a target if you want one — or simply keep count.',
  },
  {
    title: 'Every one counts.',
    body: 'Record it, feel it land, and see it join everything you’ve already done. Try it.',
  },
];

const EXAMPLES = ['sessions', 'minutes', 'pages', 'applications', 'questions', 'miles'];

export function OnboardingScreen() {
  const { width } = useWindowDimensions();
  const scroller = useRef<ScrollView>(null);
  const [page, setPage] = useState(0);
  const [tries, setTries] = useState(0);
  const press = useSharedValue(0);
  const progress = useSharedValue(0);
  const burst = useSharedValue(0);

  const finish = (create: boolean) => {
    preferences.setCompletedOnboarding(true);
    router.replace('/');
    if (create) setTimeout(() => router.push('/counter/new'), 0);
  };

  const go = (next: number) => {
    haptics.selection();
    scroller.current?.scrollTo({ x: next * width, animated: true });
    setPage(next);
  };

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const p = Math.round(e.nativeEvent.contentOffset.x / width);
    if (p !== page) setPage(p);
  };

  return (
    <SafeArea style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.skipRow}>
        {page < PAGES.length - 1 ? (
          <TextButton label="Skip" tone="subtle" onPress={() => finish(false)} />
        ) : (
          <View style={{ height: 44 }} />
        )}
      </View>
      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScroll}
        scrollEventThrottle={16}
      >
        {PAGES.map((p, i) => (
          <View key={i} style={[styles.page, { width }]} accessibilityViewIsModal={false}>
            <View style={styles.visual}>
              {i === 0 ? (
                <MiniGauge size={190} fraction={0.62}>
                  <Text style={styles.gaugeNumber}>31</Text>
                  <Text style={styles.gaugeOf}>of 50</Text>
                </MiniGauge>
              ) : null}
              {i === 1 ? (
                <View style={styles.chips}>
                  {EXAMPLES.map((e) => (
                    <View key={e} style={styles.chip}>
                      <Text style={styles.chipText}>{e}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
              {i === 2 ? (
                <View style={styles.tryZone}>
                  <Text style={styles.tryCount} accessibilityLiveRegion="polite">
                    {tries}
                  </Text>
                  <View style={styles.tryButton}>
                    <CounterParticles progress={burst} />
                    <CounterAddButton
                      progress={progress}
                      press={press}
                      label="+1"
                      accessibilityLabel="Try adding one"
                      onPressIn={() => {
                        haptics.progressPress();
                        press.value = withTiming(1, {
                          duration: 60,
                          easing: Easing.out(Easing.quad),
                        });
                        progress.value = withTiming(Math.min(1, (tries + 1) / 10), {
                          duration: 220,
                        });
                        burst.value = 0;
                        burst.value = withTiming(1, {
                          duration: 720,
                          easing: Easing.out(Easing.quad),
                        });
                        setTries((t) => t + 1);
                      }}
                      onPressOut={() => {
                        press.value = withSpring(0, { damping: 16, stiffness: 340, mass: 0.65 });
                      }}
                      onAccessibilityTap={() => setTries((t) => t + 1)}
                    />
                  </View>
                </View>
              ) : null}
            </View>
            <Text style={styles.title} accessibilityRole="header">
              {p.title}
            </Text>
            <Text style={styles.body}>{p.body}</Text>
          </View>
        ))}
      </ScrollView>
      <View style={styles.footer}>
        <View
          style={styles.dots}
          accessible
          accessibilityLabel={`Page ${page + 1} of ${PAGES.length}`}
        >
          {PAGES.map((_, i) => (
            <View key={i} style={[styles.dot, i === page && styles.dotOn]} />
          ))}
        </View>
        {page < PAGES.length - 1 ? (
          <PrimaryButton label="Continue" onPress={() => go(page + 1)} testID="onboarding-next" />
        ) : (
          <PrimaryButton
            label="Create your first Counter"
            onPress={() => finish(true)}
            testID="onboarding-create"
          />
        )}
      </View>
    </SafeArea>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.background },
  skipRow: { alignItems: 'flex-end', paddingHorizontal: SCREEN_PADDING },
  page: { paddingHorizontal: SCREEN_PADDING + 4, justifyContent: 'center', gap: space.md },
  visual: { height: 260, alignItems: 'center', justifyContent: 'center' },
  gaugeNumber: { fontSize: 52, fontWeight: '800', fontVariant: ['tabular-nums'], color: '#0390A2' },
  gaugeOf: { fontSize: 15, fontWeight: '700', color: color.textSecondary },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: space.xs,
    maxWidth: 320,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: color.card,
    borderWidth: 1,
    borderColor: color.surface,
  },
  chipText: { fontSize: 17, fontWeight: '600', color: color.textPrimary },
  tryZone: { alignSelf: 'stretch', alignItems: 'center', gap: space.sm },
  tryCount: {
    fontSize: 64,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    color: color.textPrimary,
  },
  tryButton: { width: 180, height: 150, alignItems: 'center', justifyContent: 'center' },
  title: { ...type.largeTitle, fontSize: 36, lineHeight: 42 },
  body: { ...type.body, color: color.textSecondary, fontSize: 18, lineHeight: 26, maxWidth: 520 },
  footer: { paddingHorizontal: SCREEN_PADDING, paddingBottom: space.sm, gap: space.lg },
  dots: { flexDirection: 'row', gap: 8, alignSelf: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: color.surface },
  dotOn: { backgroundColor: color.accent, width: 22 },
});
