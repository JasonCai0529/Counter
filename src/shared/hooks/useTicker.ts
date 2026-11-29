import { useEffect, useState } from 'react';

/**
 * The current time, re-read on each wall-clock second while `on` — for live
 * timers. Ticks line up with the second so a stopwatch never stutters, and
 * a return from the background shows the right time on the next tick.
 */
export function useTicker(on: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const t = Date.now();
      setNow(t);
      timer = setTimeout(tick, 1000 - (t % 1000) + 5);
    };
    tick();
    return () => clearTimeout(timer);
  }, [on]);
  return now;
}
