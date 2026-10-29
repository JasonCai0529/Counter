import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import Animated, { interpolate, type SharedValue, useAnimatedStyle } from 'react-native-reanimated';

import { logger } from '../../../platform/logging/logger';
import { applyAudioMode } from '../../../platform/audio/sounds';

/**
 * The video reward (protected native-video workaround).
 *
 * A VideoView is a native AVPlayerLayer, and native media surfaces do not
 * survive 3D transforms — under rotateY with backfaceVisibility they render a
 * frame and stop compositing, which looks exactly like a frozen video. So this
 * never rotates and is never resized by width/height animation: it is laid out
 * once at full size and only translated and scaled. The card's turn happens on
 * a plain View beside it.
 */
export function CeremonyReel({
  uri,
  box,
  open,
  dy,
  playing,
  onEnd,
}: {
  uri: string;
  box: number;
  open: SharedValue<number>;
  dy: SharedValue<number>;
  playing: boolean;
  onEnd: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const openW = Math.min(width * 0.94, 540);
  const openMaxH = height * 0.68;
  const [ratio, setRatio] = useState(1);

  // Mounted but not started: it holds on frame one until the card has turned.
  const player = useVideoPlayer({ uri }, (p) => {
    p.loop = false;
    p.muted = false;
  });

  /**
   * Drive playback from the player's own state rather than from an event: a
   * play() sent while `loading` is discarded, and an early statusChange can be
   * missed entirely. Poll until playing; give up after 6 s.
   */
  useEffect(() => {
    if (!playing) return;
    let stopped = false;
    const attempt = () => {
      if (stopped || player.playing) return;
      if (player.status === 'readyToPlay') player.play();
      if (player.status === 'error') {
        logger.warn('reward.video_error');
        stopped = true;
        onEnd();
      }
    };
    attempt();
    const id = setInterval(() => {
      if (stopped || player.playing) clearInterval(id);
      else attempt();
    }, 150);
    const give = setTimeout(() => clearInterval(id), 6000);
    return () => {
      stopped = true;
      clearInterval(id);
      clearTimeout(give);
    };
  }, [playing, player, onEnd]);

  useEventListener(player, 'playToEnd', onEnd);
  useEventListener(player, 'sourceLoad', () => {
    const size = player.videoTrack?.size;
    if (size?.width && size?.height) setRatio(Math.min(1.85, Math.max(0.52, size.width / size.height)));
  });

  // expo-video leaves the session in .playback; restoring on unmount is the
  // only point where it reliably sticks.
  useEffect(() => applyAudioMode, []);

  const openH = Math.min(openW / ratio, openMaxH);
  const from = box / openW;

  const style = useAnimatedStyle(() => {
    const t = open.value;
    return {
      opacity: interpolate(t, [0, 0.08, 1], [0, 1, 1]),
      transform: [{ translateY: t * dy.value }, { scale: interpolate(t, [0, 1], [from, 1]) }],
    };
  });

  return (
    <Animated.View style={[styles.host, { width: openW, height: openH, left: (box - openW) / 2, top: (box - openH) / 2 }, style]}>
      <Pressable style={styles.fill} onPress={onEnd} accessibilityRole="button" accessibilityLabel="Skip reward video">
        <VideoView player={player} style={styles.fill} contentFit="cover" nativeControls={false} />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', overflow: 'hidden', backgroundColor: '#040705', zIndex: 6 },
  fill: { width: '100%', height: '100%' },
});
