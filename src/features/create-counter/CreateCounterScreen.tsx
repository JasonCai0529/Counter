import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { SafeArea } from '../../shared/components/SafeArea';

import type {
  CounterGoal,
  CounterMeasure,
  CounterMode,
  CounterPeriod,
} from '../../domain/counter/types';
import { COUNTER_PERIODS } from '../../domain/counter/types';
import { parseTarget, TITLE_MAX, UNIT_MAX, validateTitle } from '../../domain/counter/validation';
import { PERIOD_DESCRIPTION, PERIOD_LABEL } from '../../domain/period/format';
import { haptics } from '../../platform/haptics/haptics';
import { minutesFromParts } from '../../shared/formatting/duration';
import { useCounterServices } from '../../services/useCounterServices';
import {
  ChoiceList,
  DurationField,
  type DurationParts,
  Group,
  IconButton,
  NumericField,
  PrimaryButton,
  SwitchRow,
  TextButton,
  TextField,
} from '../../shared/components';
import { userMessageOf } from '../../shared/errors/AppError';
import { color, SCREEN_PADDING, space, type } from '../../shared/theme';

const STEPS = 5;

/** What the "How do you want to count?" question chooses: a mode, a goal and a measure. */
export type CountStyle = 'tap' | 'amount' | 'timer' | 'single';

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
    value: 'timer' as const,
    title: 'Time it',
    detail:
      'Start a timer and stop when you’re done. It keeps going outside the app. Good for study, practice, reading.',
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
  timer: 'Time it',
  single: 'In one go',
};

/** A timer may also be "in one sitting": its goal, not its style. */
export function countStyleOf(c: {
  mode: CounterMode;
  goal: CounterGoal;
  measure?: CounterMeasure;
}): CountStyle {
  if (c.measure === 'time') return 'timer';
  return c.goal === 'single' ? 'single' : c.mode;
}

export function fromCountStyle(
  style: CountStyle,
  oneSitting = false,
): { mode: CounterMode; goal: CounterGoal; measure: CounterMeasure } {
  if (style === 'timer')
    return { mode: 'amount', goal: oneSitting ? 'single' : 'total', measure: 'time' };
  return style === 'single'
    ? { mode: 'amount', goal: 'single', measure: 'count' }
    : { mode: style, goal: 'total', measure: 'count' };
}

/**
 * A timer's target, typed as hours and minutes; empty means no target. In
 * one sitting needs one.
 */
export function timeTarget(
  parts: DurationParts,
  oneSitting: boolean,
): { ok: true; value: number | null } | { ok: false; error: string } {
  const minutes = minutesFromParts(parts.hours, parts.minutes);
  if (minutes == null && (parts.hours + parts.minutes).replace(/0/g, '') !== '')
    return { ok: false, error: 'Enter whole hours and minutes.' };
  if (minutes == null && oneSitting)
    return { ok: false, error: 'Set how long one sitting should be.' };
  return { ok: true, value: minutes };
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
  const [targetTime, setTargetTime] = useState<DurationParts>({ hours: '', minutes: '' });
  const [oneSitting, setOneSitting] = useState(false);
  const [unit, setUnit] = useState('');
  const [period, setPeriod] = useState<CounterPeriod>('daily');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const titleRef = useRef<TextInput>(null);

  const titleCheck = validateTitle(title);
  const timer = style === 'timer';
  const oneGo = style === 'single';
  const parsed = parseTarget(targetText);
  // In one go only means something against a number to reach.
  const target: typeof parsed = timer
    ? timeTarget(targetTime, oneSitting)
    : oneGo && parsed.ok && parsed.value == null
      ? { ok: false, error: 'Set how many you want to reach in one go.' }
      : parsed;
  // A timer's unit is time itself: its unit question is skipped.
  const visibleSteps = timer ? [0, 1, 2, 4] : [0, 1, 2, 3, 4];
  const position = visibleSteps.indexOf(step);

  const canContinue = step === 0 ? titleCheck.ok : step === 2 ? target.ok : true;
  const blank =
    (step === 2 &&
      !oneGo &&
      (timer ? target.ok && target.value == null && !oneSitting : targetText.trim() === '')) ||
    (step === 3 && unit.trim() === '');

  const back = () => {
    haptics.selection();
    setError(null);
    if (step === 0) router.back();
    else setStep(visibleSteps[position - 1] ?? 0);
  };

  const next = async () => {
    if (!canContinue) {
      setError(step === 0 && !titleCheck.ok ? titleCheck.error : !target.ok ? target.error : null);
      return;
    }
    setError(null);
    if (step < STEPS - 1) {
      haptics.selection();
      setStep(visibleSteps[position + 1] ?? STEPS - 1);
      return;
    }
    setBusy(true);
    try {
      const counter = await services.createCounter({
        title,
        ...fromCountStyle(style, timer && oneSitting),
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
    style === 'tap' || style === 'timer'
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
              accessibilityLabel={`Question ${position + 1} of ${visibleSteps.length}`}
            >
              {visibleSteps.map((_, i) => (
                <View key={i} style={[styles.stepBar, i <= position && styles.stepBarOn]} />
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

            {step === 2 && timer ? (
              <>
                <Text style={type.question} accessibilityRole="header">
                  {oneSitting ? 'How long in one sitting?' : 'How much time are you aiming for?'}
                </Text>
                <Text style={styles.hint}>
                  {oneSitting
                    ? 'The target is reached only when one session lasts that long. Shorter sessions are still kept in your history.'
                    : 'Optional. For example, 2 hours of study a day. Without one, every minute still adds up.'}
                </Text>
                <DurationField
                  value={targetTime}
                  onChange={(t) => {
                    setTargetTime(t);
                    setError(null);
                  }}
                  size="field"
                  autoFocus
                  label="Target"
                  testID="target-time"
                />
                {(error ?? (!target.ok ? target.error : null)) ? (
                  <Text style={styles.error}>{error ?? (!target.ok ? target.error : null)}</Text>
                ) : null}
                <Group>
                  <SwitchRow
                    label="In one sitting"
                    detail="Only a single uninterrupted session reaches the target."
                    value={oneSitting}
                    onValueChange={(v) => {
                      haptics.selection();
                      setOneSitting(v);
                      setError(null);
                    }}
                    testID="one-sitting"
                  />
                </Group>
              </>
            ) : null}

            {step === 2 && !timer ? (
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
              disabled={
                step === 0 ? !titleCheck.ok : step === 2 && (oneGo || timer) ? !target.ok : false
              }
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
