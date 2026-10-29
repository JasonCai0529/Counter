import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { SafeArea } from '../../shared/components/SafeArea';

import type { CounterGoal, CounterMode, CounterPeriod } from '../../domain/counter/types';
import { COUNTER_PERIODS } from '../../domain/counter/types';
import { parseTarget, TITLE_MAX, UNIT_MAX, validateTitle } from '../../domain/counter/validation';
import { PERIOD_DESCRIPTION, PERIOD_LABEL } from '../../domain/period/format';
import { haptics } from '../../platform/haptics/haptics';
import { useCounterServices } from '../../services/useCounterServices';
import {
  ChoiceList,
  IconButton,
  NumericField,
  PrimaryButton,
  TextButton,
  TextField,
} from '../../shared/components';
import { userMessageOf } from '../../shared/errors/AppError';
import { color, SCREEN_PADDING, space, type } from '../../shared/theme';

const STEPS = 5;

/** What the "How do you want to count?" question chooses: a mode plus a goal. */
export type CountStyle = 'tap' | 'amount' | 'single';

export const MODE_OPTIONS = [
  {
    value: 'tap' as const,
    title: 'One tap at a time',
    detail: 'Each tap adds one. Good for sessions, workouts, applications.',
  },
  {
    value: 'amount' as const,
    title: 'Enter an amount',
    detail: 'Type how much each time. Good for minutes, pages, miles.',
  },
  {
    value: 'single' as const,
    title: 'In one go',
    detail:
      'Log each attempt. The target only counts when one attempt reaches it: 10 push-ups in a row, not 1 + 1 + 8.',
  },
];

export const COUNT_STYLE_LABEL: Record<CountStyle, string> = {
  tap: 'One tap at a time',
  amount: 'Enter an amount',
  single: 'In one go',
};

export function countStyleOf(c: { mode: CounterMode; goal: CounterGoal }): CountStyle {
  return c.goal === 'single' ? 'single' : c.mode;
}

export function fromCountStyle(style: CountStyle): { mode: CounterMode; goal: CounterGoal } {
  return style === 'single' ? { mode: 'amount', goal: 'single' } : { mode: style, goal: 'total' };
}

export const PERIOD_OPTIONS = COUNTER_PERIODS.map((p) => ({
  value: p,
  title: PERIOD_LABEL[p],
  detail: PERIOD_DESCRIPTION[p],
}));

/**
 * One question at a time (docs/03). Reward and reminder are deliberately
 * absent: they are introduced later, in the Counter's settings.
 */
export function CreateCounterScreen() {
  const services = useCounterServices();
  const [step, setStep] = useState(0);
  const [title, setTitle] = useState('');
  const [style, setStyle] = useState<CountStyle>('tap');
  const [targetText, setTargetText] = useState('');
  const [unit, setUnit] = useState('');
  const [period, setPeriod] = useState<CounterPeriod>('daily');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const titleRef = useRef<TextInput>(null);

  const titleCheck = validateTitle(title);
  const oneGo = style === 'single';
  const parsed = parseTarget(targetText);
  // In one go only means something against a number to reach.
  const target: typeof parsed =
    oneGo && parsed.ok && parsed.value == null
      ? { ok: false, error: 'Set how many you want to reach in one go.' }
      : parsed;

  const canContinue = step === 0 ? titleCheck.ok : step === 2 ? target.ok : true;
  const blank =
    (step === 2 && targetText.trim() === '' && !oneGo) || (step === 3 && unit.trim() === '');

  const back = () => {
    haptics.selection();
    setError(null);
    if (step === 0) router.back();
    else setStep(step - 1);
  };

  const next = async () => {
    if (!canContinue) {
      setError(step === 0 && !titleCheck.ok ? titleCheck.error : !target.ok ? target.error : null);
      return;
    }
    setError(null);
    if (step < STEPS - 1) {
      haptics.selection();
      setStep(step + 1);
      return;
    }
    setBusy(true);
    try {
      const counter = await services.createCounter({
        title,
        ...fromCountStyle(style),
        target: target.ok ? target.value : null,
        unit,
        period,
      });
      haptics.selection();
      router.replace(`/counter/${counter.id}`);
    } catch (e) {
      setError(userMessageOf(e));
      setBusy(false);
    }
  };

  // Swipe right (the iOS back gesture) walks back one question; on the first
  // question it leaves the wizard. Vertical drags stay with the ScrollView.
  const swipeBack = Gesture.Pan()
    .runOnJS(true)
    .activeOffsetX(24)
    .failOffsetY([-14, 14])
    .onEnd((e) => {
      if (e.translationX > 70 || e.velocityX > 650) back();
    });

  const unitExample =
    style === 'tap'
      ? 'sessions, workouts, applications'
      : style === 'single'
        ? 'push-ups, seconds, laps'
        : 'minutes, pages, miles';

  return (
    <SafeArea style={styles.screen} edges={['top', 'bottom']}>
      <GestureDetector gesture={swipeBack}>
        <KeyboardAvoidingView behavior="padding" style={styles.fill}>
          <View style={styles.top}>
            <IconButton
              icon={step === 0 ? 'close' : 'chevronLeft'}
              onPress={back}
              accessibilityLabel={step === 0 ? 'Cancel' : 'Previous question'}
            />
            <View
              style={styles.steps}
              accessible
              accessibilityLabel={`Question ${step + 1} of ${STEPS}`}
            >
              {Array.from({ length: STEPS }, (_, i) => (
                <View key={i} style={[styles.stepBar, i <= step && styles.stepBarOn]} />
              ))}
            </View>
            <View style={styles.topSpacer} />
          </View>

          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            {step === 0 ? (
              <>
                <Text style={type.question} accessibilityRole="header">
                  What are you making progress on?
                </Text>
                <TextField
                  ref={titleRef}
                  testID="title-input"
                  value={title}
                  onChangeText={(t) => {
                    setTitle(t);
                    setError(null);
                  }}
                  placeholder="Gym, Reading, Job applications"
                  autoFocus
                  maxLength={TITLE_MAX}
                  returnKeyType="next"
                  onSubmitEditing={next}
                  accessibilityLabel="Counter name"
                  error={error}
                />
              </>
            ) : null}

            {step === 1 ? (
              <>
                <Text style={type.question} accessibilityRole="header">
                  How do you want to count?
                </Text>
                <ChoiceList
                  options={MODE_OPTIONS}
                  value={style}
                  onChange={(m) => (haptics.selection(), setStyle(m))}
                  accessibilityLabel="Counting mode"
                />
              </>
            ) : null}

            {step === 2 ? (
              <>
                <Text style={type.question} accessibilityRole="header">
                  {oneGo ? 'How many in one go?' : 'Do you have a target?'}
                </Text>
                <Text style={styles.hint}>
                  {oneGo
                    ? 'The target is reached only when a single attempt gets there, without stopping. Smaller attempts are still kept in your history.'
                    : 'Optional. A target gives you a milestone to celebrate. Without one, every bit still adds up.'}
                </Text>
                <NumericField
                  testID="target-input"
                  value={targetText}
                  onChangeText={(t) => {
                    setTargetText(t);
                    setError(null);
                  }}
                  placeholder={oneGo ? 'For example, 10' : 'No target'}
                  autoFocus
                  accessibilityLabel={oneGo ? 'Target in one go' : 'Target'}
                  error={error ?? (!parsed.ok ? parsed.error : null)}
                />
              </>
            ) : null}

            {step === 3 ? (
              <>
                <Text style={type.question} accessibilityRole="header">
                  What does the number represent?
                </Text>
                <Text style={styles.hint}>Optional. For example: {unitExample}.</Text>
                <TextField
                  testID="unit-input"
                  value={unit}
                  onChangeText={setUnit}
                  placeholder="Unit"
                  autoFocus
                  maxLength={UNIT_MAX}
                  returnKeyType="next"
                  onSubmitEditing={next}
                  accessibilityLabel="Unit"
                />
              </>
            ) : null}

            {step === 4 ? (
              <>
                <Text style={type.question} accessibilityRole="header">
                  How should progress be measured?
                </Text>
                <ChoiceList
                  options={PERIOD_OPTIONS}
                  value={period}
                  onChange={(p) => (haptics.selection(), setPeriod(p))}
                  accessibilityLabel="Period"
                />
                {error ? <Text style={styles.error}>{error}</Text> : null}
              </>
            ) : null}
          </ScrollView>

          <View style={styles.bottom}>
            {blank ? <TextButton label="Skip" onPress={next} tone="subtle" /> : null}
            <PrimaryButton
              testID="wizard-next"
              label={
                step === STEPS - 1 ? 'Start counting' : blank ? 'Continue without one' : 'Continue'
              }
              onPress={next}
              disabled={step === 0 ? !titleCheck.ok : step === 2 && oneGo ? !target.ok : false}
              busy={busy}
              style={styles.cta}
            />
          </View>
        </KeyboardAvoidingView>
      </GestureDetector>
    </SafeArea>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.background },
  fill: { flex: 1 },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.xs,
    gap: space.sm,
    height: 52,
  },
  steps: { flex: 1, flexDirection: 'row', gap: 6 },
  stepBar: { flex: 1, height: 4, borderRadius: 2, backgroundColor: color.surface },
  stepBarOn: { backgroundColor: color.accent },
  topSpacer: { width: 44 },
  body: { paddingHorizontal: SCREEN_PADDING, paddingTop: space.xl, gap: space.lg },
  hint: { ...type.secondary, fontSize: 16, lineHeight: 22, marginTop: -space.xs },
  error: { ...type.caption, color: color.destructive },
  bottom: {
    paddingHorizontal: SCREEN_PADDING,
    paddingBottom: space.sm,
    gap: space.xs,
    alignItems: 'center',
  },
  cta: { alignSelf: 'stretch' },
});
