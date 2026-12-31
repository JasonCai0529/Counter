import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import type { CounterReadModel } from '../../data/queries/readModels';
import { type AudioClip, canTrim, CLIP_LENGTHS_MS } from '../../domain/reward/types';
import { getStagedSound, playableRewardUri } from '../../platform/media/rewardFiles';
import { useCounterServices } from '../../services/useCounterServices';
import { EmptyState, Screen } from '../../shared/components';
import { userMessageOf } from '../../shared/errors/AppError';
import { AudioTrimmer } from './AudioTrimmer';

/** A new sound starts on the shortest part, like a story's music. */
const NEW_SOUND_CLIP: AudioClip = { startMs: 0, lengthMs: CLIP_LENGTHS_MS[0] };

/**
 * Reward → choose the part of a sound that plays (D-057). With `stagedId`
 * it finishes a new pick (nothing is saved until Save; leaving discards the
 * pick and keeps the previous reward); without, it changes the current
 * sound's part.
 */
export function RewardTrimScreen({
  detail,
  stagedId,
}: {
  detail: CounterReadModel;
  stagedId?: string;
}) {
  const services = useCounterServices();
  const { counter, reward } = detail;
  const [staged] = useState(() => (stagedId ? getStagedSound(stagedId) : null));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const saved = useRef(false);

  // Leaving a new pick without saving forgets it.
  useEffect(() => {
    if (!stagedId) return;
    return () => {
      if (!saved.current) services.discardStagedSound(stagedId);
    };
  }, [stagedId, services]);

  const source = staged
    ? { uri: staged.uri, name: staged.name, durationMs: staged.durationMs, clip: NEW_SOUND_CLIP }
    : reward?.kind === 'audio' && canTrim(reward.durationMs)
      ? (() => {
          const uri = playableRewardUri(reward);
          return uri
            ? { uri, name: reward.originalName, durationMs: reward.durationMs!, clip: reward.clip }
            : null;
        })()
      : null;

  if (!source) {
    return (
      <Screen>
        <EmptyState
          title="This sound isn’t available."
          body="Go back and choose the sound again."
        />
      </Screen>
    );
  }

  const save = async (clip: AudioClip | null) => {
    setBusy(true);
    setMessage(null);
    try {
      if (staged && stagedId) {
        saved.current = true;
        const result = await services.saveTrimmedSound(counter.id, stagedId, clip);
        if (result.status === 'rejected') {
          setMessage(result.reason);
          return;
        }
      } else {
        await services.setRewardClip(counter.id, clip);
      }
      router.back();
    } catch (e) {
      setMessage(userMessageOf(e, 'reward_install_failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <AudioTrimmer
        uri={source.uri}
        name={source.name}
        durationMs={source.durationMs}
        initialClip={source.clip}
        saveLabel={staged ? 'Save reward' : 'Save'}
        busy={busy}
        message={message}
        onSave={save}
        onCancel={() => router.back()}
      />
    </Screen>
  );
}
