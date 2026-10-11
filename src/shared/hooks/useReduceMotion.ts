import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** Ref form for hot paths (no re-render) plus state for layout decisions. */
export function useReduceMotion() {
  const ref = useRef(false);
  const [value, setValue] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => {
      if (!alive) return;
      ref.current = v;
      setValue(v);
    });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (v) => {
      ref.current = v;
      setValue(v);
    });
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return { reduceMotionRef: ref, reduceMotion: value };
}
