import { useAudioPlayer } from 'expo-audio';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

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
  Row,
  Screen,
  Section,
  SecondaryButton,
} from '../../shared/components';
import { userMessageOf } from '../../shared/errors/AppError';
import { color, radius, space, type } from '../../shared/theme';

function VideoPreview({ uri }: { uri: string }) {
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
      <Text style={styles.intro}>
        A personal reward plays at the end of the celebration when you reach your target. Without
        one, Counter’s built-in celebration still plays.
      </Text>
      {counter.target == null ? (
        <Card style={styles.note}>
          <Text style={styles.noteText}>
            This Counter has no target, so a reward won’t play. Add a target in settings to use one.
          </Text>
        </Card>
      ) : null}

      {reward ? (
        <Section title="Current reward">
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
        title={reward ? 'Replace' : 'Choose a reward'}
        footer={`Videos up to ${VIDEO_MAX_BYTES / 1024 / 1024} MB and ${VIDEO_MAX_MS / 1000} seconds. Sounds up to ${AUDIO_MAX_MS / 1000} seconds. Counter keeps its own private copy.`}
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

      {message ? (
        <Text style={styles.message} accessibilityLiveRegion="polite">
          {busy ? 'Working…' : message}
        </Text>
      ) : busy && busy !== 'remove' ? (
        <Text style={styles.message}>Saving…</Text>
      ) : null}

      {reward ? (
        <Group>
          <Row label="Remove reward" tone="destructive" onPress={remove} disabled={busy != null} />
        </Group>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { ...type.secondary, fontSize: 16, lineHeight: 22 },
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
});
