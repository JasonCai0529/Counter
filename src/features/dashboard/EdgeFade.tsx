import { useId } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { useTheme } from '../../shared/theme';

export const FADE_H = 16;

/** Softens the edge where the Counters scroll under the Dashboard's fixed parts. */
export function EdgeFade({ edge }: { edge: 'top' | 'bottom' }) {
  const { color } = useTheme();
  const id = useId();
  const solidAt = edge === 'top' ? 0 : 1;
  return (
    <Svg
      pointerEvents="none"
      style={[styles.fade, edge === 'top' ? styles.top : styles.bottom]}
      width="100%"
      height={FADE_H}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={color.background} stopOpacity={1 - solidAt} />
          <Stop offset="1" stopColor={color.background} stopOpacity={solidAt} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  fade: { position: 'absolute', left: 0, right: 0 },
  top: { top: 0 },
  bottom: { bottom: 0 },
});
