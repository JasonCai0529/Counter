import { useAudioPlayer } from 'expo-audio';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../shared/components/Text';

import type { CounterReadModel } from '../../data/queries/readModels';
import {
  AUDIO_MAX_MS,
  type CounterReward,
  VIDEO_MAX_BYTES,
  VIDEO_MAX_MS,
} from '../../domain/reward/types';
import { applyAudioMode } from '../../platform/audio/sounds';
import { playableRewardUri } from '../../platform/media/rewardFiles';
import { useCounterServices } from '../../services/useCounterServices';
import {
  Card,
  confirm,
  Group,
  Icon,
  Row,
  Screen,
  Section,
  SecondaryButton,
} from '../../shared/components';
import { userMessageOf } from '../../shared/errors/AppError';
import { numberFormat } from '../../shared/formatting/measure';
import { createStyles, radius, space, useTheme } from '../../shared/theme';
import { MiniGauge } from '../dashboard/MiniGauge';

/** The sequence the reward joins, shown before anything is chosen. */
function HowItWorks({ target }: { target: string | null }) {
  const styles = useStyles();
  const { color } = useTheme();
  const steps = [
    {
      key: 'reach',
      visual: (
        <MiniGauge size={46} fraction={1} tickColor={color.card}>
          <Icon name="check" size={16} />
        </MiniGauge>
      ),
      label: target != null ? `You reach ${target}` : 'You reach your target',
    },
    {
      key: 'celebrate',
      visual: (
        <View style={styles.burst}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <View
              key={i}
              style={[
                styles.spark,
                {
                  backgroundColor: [
                    '#FFC93C',
                    '#FF6B6B',
                    '#5CC8FF',
                    '#8DEE99',
                    '#D89AFF',
                    '#2985D3',
                  ][i],
                  transform: [{ rotate: `${i * 60}deg` }, { translateY: -15 }],
                },
              ]}
            />
          ))}
        </View>
      ),
      label: 'Counter celebrates',
    },
    {
      key: 'play',
      visual: (
        <View style={styles.playBadge}>
          <Icon name="gift" size={24} tint={color.onAccent} />
        </View>
      ),
      label: 'Your clip plays',
    },
  ];
  return (
    <Card style={styles.how}>
      <View
        style={styles.steps}
        accessible
        accessibilityLabel={steps.map((st) => st.label).join(', then ')}
      >
        {steps.map((st, i) => (
          <View key={st.key} style={styles.stepWrap}>
            <View style={styles.step}>
              <View style={styles.visual}>{st.visual}</View>
              <Text style={styles.stepLabel}>{st.label}</Text>
            </View>
            {i < steps.length - 1 ? (
              <Icon name="chevronRight" size={16} tint={color.textMuted} />
            ) : null}
          </View>
        ))}
      </View>
      <Text style={styles.howBody}>
        Pick a song, a cheer, a clip of someone you love — anything that makes reaching the target
        feel like yours. It plays only on the moment you cross the target.
      </Text>
    </Card>
  );
}

function VideoPreview({ uri }: { uri: string }) {
  const styles = useStyles();
  const player = useVideoPlayer({ uri }, (p) => {
    p.loop = false;
  });
  useEffect(() => applyAudioMode, []);
  return (
    <View style={styles.video}>
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="contain"
        nativeControls
      />
    </View>
  );
}

function AudioPreview({ uri }: { uri: string }) {
  const player = useAudioPlayer({ uri });
  return (
    <SecondaryButton
      label="Play sound"
      onPress={() => player.seekTo(0).then(() => player.play())}
    />
  );
}

function describe(r: CounterReward): string {
  const secs = r.durationMs != null ? `${(r.durationMs / 1000).toFixed(1)} s` : null;
  const mb = `${(r.bytes / 1024 / 1024).toFixed(1)} MB`;
  return [r.kind === 'video' ? 'Video' : 'Sound', secs, mb].filter(Boolean).join(', ');
}

/** Counter Settings → Reward (docs/03): choose, preview, replace or remove. */
export function RewardScreen({ detail }: { detail: CounterReadModel }) {
  const styles = useStyles();
  const { type } = useTheme();
  const { counter, reward } = detail;
  const services = useCounterServices();
  const [busy, setBusy] = useState<'audio' | 'video' | 'remove' | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const uri = playableRewardUri(reward);

  const pick = async (kind: 'audio' | 'video') => {
    setBusy(kind);
    setMessage(null);
    try {
      const result = await services.pickReward(counter.id, kind);
      if (result.status === 'rejected') setMessage(result.reason);
      if (result.status === 'saved') setMessage(reward ? 'Reward replaced.' : 'Reward saved.');
    } catch (e) {
      setMessage(userMessageOf(e, 'reward_install_failed'));
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    const ok = await confirm({
      title: 'Remove this reward?',
      message: 'Counter’s copy is deleted. The original in your library or Files is not touched.',
      confirmLabel: 'Remove',
      destructive: true,
    });
    if (!ok) return;
    setBusy('remove');
    try {
      await services.removeReward(counter.id);
      setMessage('Reward removed. The built-in celebration still plays.');
    } catch (e) {
      setMessage(userMessageOf(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen>
      <HowItWorks target={counter.target != null ? numberFormat(counter)(counter.target) : null} />
      {message ? (
        <Text style={styles.message} accessibilityLiveRegion="polite">
          {message}
        </Text>
      ) : null}
      {counter.target == null ? (
        <Card style={styles.note}>
          <Text style={styles.noteText}>
            This Counter has no target, so a reward won’t play. Add a target in settings to use one.
          </Text>
        </Card>
      ) : null}

      {reward ? (
        <Section title="Your reward clip">
          <Card style={styles.current}>
            <Text style={type.bodyStrong} numberOfLines={2}>
              {reward.originalName}
            </Text>
            <Text style={type.secondary}>{describe(reward)}</Text>
            {uri ? (
              reward.kind === 'video' ? (
                <VideoPreview uri={uri} />
              ) : (
                <AudioPreview uri={uri} />
              )
            ) : (
              <Text style={styles.missing}>
                The file is missing. The built-in celebration will play instead — choose a new
                reward or remove this one.
              </Text>
            )}
          </Card>
        </Section>
      ) : null}

      <Section
        title={reward ? 'Replace your clip' : 'Choose your clip'}
        footer={`Videos up to ${VIDEO_MAX_BYTES / 1024 / 1024} MB and ${VIDEO_MAX_MS / 1000} seconds. Sounds up to ${AUDIO_MAX_MS / 1000} seconds. Counter keeps its own private copy. Without a clip, the built-in celebration still plays.`}
      >
        <Group>
          <Row
            label="Choose a video"
            detail="From your photo library"
            chevron
            onPress={() => pick('video')}
            disabled={busy != null}
          />
          <Row
            label="Choose a sound"
            detail="From Files"
            chevron
            onPress={() => pick('audio')}
            disabled={busy != null}
          />
        </Group>
      </Section>

      {reward ? (
        <Group>
          <Row label="Remove reward" tone="destructive" onPress={remove} disabled={busy != null} />
        </Group>
      ) : null}
    </Screen>
  );
}

const useStyles = createStyles(({ color, type }) => ({
  how: { gap: space.md, paddingVertical: space.md },
  steps: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  stepWrap: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  step: { flex: 1, alignItems: 'center', gap: space.xs },
  visual: { height: 50, alignItems: 'center', justifyContent: 'center' },
  stepLabel: { fontSize: 13, fontWeight: '600', color: color.textPrimary, textAlign: 'center' },
  burst: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  spark: { position: 'absolute', width: 9, height: 9, borderRadius: 5 },
  playBadge: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: color.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  howBody: { ...type.secondary, fontSize: 15, lineHeight: 21 },
  note: { padding: space.md },
  noteText: { ...type.secondary, color: color.textPrimary },
  current: { gap: space.xs },
  video: {
    marginTop: space.xs,
    aspectRatio: 16 / 10,
    borderRadius: radius.control,
    overflow: 'hidden',
    backgroundColor: color.mediaScrim,
  },
  missing: { ...type.secondary, color: color.destructive },
  message: { ...type.secondary, color: color.textPrimary },
}));
