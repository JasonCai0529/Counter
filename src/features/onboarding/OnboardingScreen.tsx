import { router } from 'expo-router';
import { useRef, useState } from 'react';
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  ScrollView,
  useWindowDimensions,
  View,
} from 'react-native';
import { Text } from '../../shared/components/Text';

import { haptics } from '../../platform/haptics/haptics';
import { preferences } from '../../platform/preferences/preferences';
import { PrimaryButton, TextButton } from '../../shared/components';
import { SafeArea } from '../../shared/components/SafeArea';
import { useReduceMotion } from '../../shared/hooks/useReduceMotion';
import { createStyles, SCREEN_PADDING, space } from '../../shared/theme';
import { FloatingTags } from './demos/FloatingTags';
import { TapDemo } from './demos/TapDemo';
import { TargetDemo } from './demos/TargetDemo';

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

export function OnboardingScreen() {
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const scroller = useRef<ScrollView>(null);
  const [page, setPage] = useState(0);
  const { reduceMotion } = useReduceMotion();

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
              {i === 0 ? <TargetDemo active={page === 0} reduceMotion={reduceMotion} /> : null}
              {i === 1 ? <FloatingTags active={page === 1} reduceMotion={reduceMotion} /> : null}
              {i === 2 ? <TapDemo active={page === 2} reduceMotion={reduceMotion} /> : null}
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

const useStyles = createStyles(({ color, type }) => ({
  screen: { flex: 1, backgroundColor: color.background },
  skipRow: { alignItems: 'flex-end', paddingHorizontal: SCREEN_PADDING },
  page: { paddingHorizontal: SCREEN_PADDING + 4, justifyContent: 'center', gap: space.md },
  visual: { height: 280, alignItems: 'center', justifyContent: 'center' },
  title: { ...type.largeTitle, fontSize: 36, lineHeight: 42 },
  body: { ...type.body, color: color.textSecondary, fontSize: 18, lineHeight: 26, maxWidth: 520 },
  footer: { paddingHorizontal: SCREEN_PADDING, paddingBottom: space.sm, gap: space.lg },
  dots: { flexDirection: 'row', gap: 8, alignSelf: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: color.surface },
  dotOn: { backgroundColor: color.accent, width: 22 },
}));
