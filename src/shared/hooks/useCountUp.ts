import { useEffect, useRef, useState } from 'react';

import { useReduceMotion } from './useReduceMotion';

const DURATION_MS = 700;
/** Lets a pushed screen settle first, so the count is seen. */
const DELAY_MS = 220;

/**
 * A number that counts to `to`: up from 0 when it first appears, then from
 * where it stands whenever `to` changes. Whole numbers count in whole steps.
 * With Reduce Motion it is always `to`.
 */
export function useCountUp(to: number): number {
  const { reduceMotion: still } = useReduceMotion();
  const at = useRef(0);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const from = at.current;
    if (still || from === to) return;
    let started: number | null = null;
    let frame = requestAnimationFrame(function step(now: number) {
      started ??= now;
      const t = Math.min(1, Math.max(0, (now - started - DELAY_MS) / DURATION_MS));
      const eased = 1 - (1 - t) ** 3;
      const v = from + (to - from) * eased;
      at.current = t === 1 ? to : Number.isInteger(to) ? Math.round(v) : v;
      setShown(at.current);
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [to, still]);

  return still ? to : shown;
}
