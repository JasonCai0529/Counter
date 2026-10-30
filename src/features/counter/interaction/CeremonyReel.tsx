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
 *
 * The box takes the clip's own shape (as the person recorded it) and the
 * picture is fitted, never cropped.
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
  const maxW = Math.min(width * 0.94, 540);
  const maxH = height * 0.66;
  /** Displayed width / height. Null until measured; the box stays hidden until the leap. */
  const [ratio, setRatio] = useState<number | null>(null);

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

  /**
   * The track's natural size ignores its rotation flag — an iPhone portrait
   * clip is stored 1920×1080 and turned on playback — so the shape comes from
   * a decoded frame, which expo-video renders with the rotation applied.
   */
  useEffect(() => {
    let live = true;
    player
      .generateThumbnailsAsync(0, { maxWidth: 96, maxHeight: 96 })
      .then(([thumb]) => {
        if (live && thumb && thumb.width > 0 && thumb.height > 0) setRatio(thumb.width / thumb.height);
      })
      .catch((e) => logger.warn('reward.video_measure_failed', undefined, e));
    return () => {
      live = false;
    };
  }, [player]);

  useEventListener(player, 'playToEnd', onEnd);
  useEventListener(player, 'sourceLoad', () => {
    // Fallback only: right for unrotated clips, and `contain` keeps the rest uncropped.
    const size = player.videoTrack?.size;
    if (size?.width && size?.height) setRatio((r) => r ?? size.width / size.height);
  });

  // expo-video leaves the session in .playback; restoring on unmount is the
  // only point where it reliably sticks.
  useEffect(() => applyAudioMode, []);

  // Fit the clip's shape inside the space, keeping its proportions exactly.
  const shape = ratio ?? 9 / 16;
  const fitsWidth = maxW / shape <= maxH;
  const openW = fitsWidth ? maxW : maxH * shape;
  const openH = fitsWidth ? maxW / shape : maxH;
  // Starts no bigger than the card it rises from.
  const from = Math.min(box / openW, box / openH);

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
        <VideoView player={player} style={styles.fill} contentFit="contain" nativeControls={false} />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', overflow: 'hidden', borderRadius: 24, zIndex: 6 },
  fill: { width: '100%', height: '100%' },
});
